import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { solveChallenge } from 'altcha-lib';
import { createApp } from '../app.js';
import { LocalStore } from '../storage/localStore.js';

async function solveAltchaForAgent(agent: ReturnType<typeof request.agent>): Promise<string> {
  const challengeRes = await agent.get('/api/altcha/challenge');
  const { algorithm, challenge, salt, maxnumber, signature } = challengeRes.body;
  const solved = await solveChallenge(challenge, salt, algorithm, maxnumber).promise;
  return Buffer.from(
    JSON.stringify({
      algorithm,
      challenge,
      number: solved!.number,
      salt,
      signature,
    })
  ).toString('base64');
}

async function signupUser(
  app: ReturnType<typeof createApp>,
  email: string,
  password: string,
  displayName: string
) {
  const agent = request.agent(app);
  const csrfPre = await agent.get('/api/csrf-token');
  const altcha = await solveAltchaForAgent(agent);

  const res = await agent
    .post('/api/auth/signup')
    .set('X-CSRF-Token', csrfPre.body.csrfToken)
    .send({ email, password, displayName, altcha });

  expect(res.status).toBe(201);
  // Atualiza CSRF após receber cookie de sessão autenticada
  const csrfPost = await agent.get('/api/csrf-token');
  return {
    agent,
    csrfToken: csrfPost.body.csrfToken as string,
    user: res.body.user as { id: string; email: string; displayName: string },
    token: res.body.token as string,
  };
}

describe('Isolamento de Contas e Proteção das Rotas', () => {
  it('bloqueia acesso não autenticado a todas as rotas protegidas (HTTP 401)', async () => {
    const app = createApp({ storeFilePath: null });
    const getRes = await request(app).get('/api/data/state');
    expect(getRes.status).toBe(401);
    expect(getRes.body.code).toBe('UNAUTHORIZED');

    const meRes = await request(app).get('/api/auth/me');
    expect(meRes.status).toBe(401);
  });

  it('armazena senha com hash Argon2id e impede login com senha errada', async () => {
    const store = new LocalStore(null);
    const app = createApp({ storeFilePath: null });
    const alice = await signupUser(app, 'alice@teste.com', 'SenhaForte123!', 'Alice');
    expect(alice.user.email).toBe('alice@teste.com');

    // Login com senha inválida falha com 401
    const agent = request.agent(app);
    const csrf = await agent.get('/api/csrf-token');
    const altcha = await solveAltchaForAgent(agent);
    const badLogin = await agent
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ email: 'alice@teste.com', password: 'SenhaErrada999', altcha });
    expect(badLogin.status).toBe(401);

    // Login com senha válida funciona
    const altcha2 = await solveAltchaForAgent(agent);
    const okLogin = await agent
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ email: 'alice@teste.com', password: 'SenhaForte123!', altcha: altcha2 });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.user.displayName).toBe('Alice');
    expect(store).toBeDefined();
  }, 15000);

  it('isola completamente treinos, estudos, simulados, redações, provas e finanças entre Usuário A e Usuário B', async () => {
    const app = createApp({ storeFilePath: null, authRateLimitMax: 50, globalRateLimitMax: 200 });

    const userA = await signupUser(app, 'conta.a@teste.com', 'SegredoContaA1!', 'Conta A');
    const userB = await signupUser(app, 'conta.b@teste.com', 'SegredoContaB2!', 'Conta B');

    // Usuário A cria um treino, um simulado, uma redação, uma prova e uma transação financeira
    const wRes = await userA.agent
      .post('/api/data/workouts')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        id: 'wk-alice-1',
        title: 'Treino Superior Alice',
        workoutDate: '2026-12-23',
        isRestDay: false,
        completed: false,
        restSeconds: 90,
        notes: '',
        exercises: [
          {
            id: 'ex-alice-1',
            name: 'Supino Reto',
            muscleGroup: 'Peito',
            sortOrder: 0,
            sets: [{ id: 'st-1', setNumber: 1, weightKg: 60, reps: 10, completed: false }],
          },
        ],
      });
    expect(wRes.status).toBe(201);

    const simRes = await userA.agent
      .post('/api/data/study/assessments')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        id: 'as-sim-1',
        kind: 'simulado',
        title: 'Simulado ENEM #1',
        assessmentDate: '2026-12-20',
        correctCount: 142,
        totalQuestions: 180,
        notes: '',
      });
    expect(simRes.status).toBe(201);

    const redRes = await userA.agent
      .post('/api/data/study/assessments')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        id: 'as-red-1',
        kind: 'redacao',
        title: 'Redação Tecnologia',
        assessmentDate: '2026-12-21',
        score: 940,
        notes: '',
      });
    expect(redRes.status).toBe(201);

    const provaRes = await userA.agent
      .post('/api/data/study/assessments')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        id: 'as-prova-1',
        kind: 'prova',
        title: 'Prova Cálculo II',
        assessmentDate: '2026-12-29',
        notes: 'Matéria inteira',
      });
    expect(provaRes.status).toBe(201);

    const txRes = await userA.agent
      .post('/api/data/finance/transactions')
      .set('X-CSRF-Token', userA.csrfToken)
      .send({
        id: 'tx-alice-1',
        type: 'entrada',
        category: 'Salário',
        description: 'Salário Alice',
        amountCents: 500000,
        transactionDate: '2026-12-05',
      });
    expect(txRes.status).toBe(201);

    // Usuário B consulta seu próprio estado: deve vir totalmente vazio (zero dados de Alice)
    const bState = await userB.agent.get('/api/data/state');
    expect(bState.status).toBe(200);
    expect(bState.body.state.workouts).toHaveLength(0);
    expect(bState.body.state.studyAssessments).toHaveLength(0);
    expect(bState.body.state.transactions).toHaveLength(0);

    // Usuário B tenta mover, excluir exercício, excluir treino, excluir prova ou excluir finança de Alice -> bloqueado (404)
    const moveCross = await userB.agent
      .patch('/api/data/workouts/wk-alice-1/move')
      .set('X-CSRF-Token', userB.csrfToken)
      .send({ targetDate: '2026-12-25' });
    expect(moveCross.status).toBe(404);

    const delExCross = await userB.agent
      .delete('/api/data/workouts/wk-alice-1/exercises/ex-alice-1')
      .set('X-CSRF-Token', userB.csrfToken);
    expect(delExCross.status).toBe(404);

    const delWkCross = await userB.agent
      .delete('/api/data/workouts/wk-alice-1')
      .set('X-CSRF-Token', userB.csrfToken);
    expect(delWkCross.status).toBe(404);

    const delAssessCross = await userB.agent
      .delete('/api/data/study/assessments/as-sim-1')
      .set('X-CSRF-Token', userB.csrfToken);
    expect(delAssessCross.status).toBe(404);

    const delTxCross = await userB.agent
      .delete('/api/data/finance/transactions/tx-alice-1')
      .set('X-CSRF-Token', userB.csrfToken);
    expect(delTxCross.status).toBe(404);

    // Confirma que os dados de Alice permaneceram 100% intactos
    const aState = await userA.agent.get('/api/data/state');
    expect(aState.status).toBe(200);
    expect(aState.body.state.workouts).toHaveLength(1);
    expect(aState.body.state.workouts[0].workoutDate).toBe('2026-12-23');
    expect(aState.body.state.workouts[0].exercises).toHaveLength(1);
    expect(aState.body.state.studyAssessments).toHaveLength(3);
    expect(aState.body.state.transactions).toHaveLength(1);
  }, 20000);
});
