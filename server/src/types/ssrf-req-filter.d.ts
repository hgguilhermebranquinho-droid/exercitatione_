declare module 'ssrf-req-filter' {
  import type http from 'node:http';
  import type https from 'node:https';
  export default function ssrfFilter(url: string): http.Agent | https.Agent;
}
