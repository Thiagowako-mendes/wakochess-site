// Edge Function "sala": partidas on-line por link, sem cadastro.
// Publicar com verify_jwt = false: a identidade do jogador é a chave secreta conferida em servico.js.
import { atender } from "./servico.js";

const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const CHAVE: string = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ??
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H: Record<string, string> = { apikey: CHAVE, "Content-Type": "application/json" };
if (CHAVE.startsWith("eyJ")) H.Authorization = "Bearer " + CHAVE; // só as chaves antigas são JWT

async function rest(caminho: string, op: RequestInit & { headers?: Record<string, string> } = {}) {
  const r = await fetch(URL_BASE + "/rest/v1/" + caminho, { ...op, headers: { ...H, ...op.headers } });
  if (!r.ok && r.status !== 409) throw new Error("banco " + r.status + " " + (await r.text()));
  return r;
}
const antes = (ms: number) => new Date(Date.now() - ms).toISOString();

const banco = {
  async ler(codigo: string) {
    return (await (await rest(`salas?codigo=eq.${codigo}&select=versao,estado`)).json())[0] ?? null;
  },
  async criar(codigo: string, estado: unknown, origem: string) {
    const r = await rest("salas", { method: "POST", body: JSON.stringify({ codigo, estado, origem }) });
    await r.body?.cancel();
    return r.status !== 409;
  },
  async trocar(codigo: string, versao: number, estado: unknown) {
    const r = await rest(`salas?codigo=eq.${codigo}&versao=eq.${versao}&select=versao`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ versao: versao + 1, estado, atualizada_em: new Date().toISOString() }),
    });
    return (await r.json()).length === 1;
  },
  async contar(origem: string) {
    const r = await rest(`salas?origem=eq.${origem}&criada_em=gt.${antes(36e5)}&select=codigo&limit=30`);
    return (await r.json()).length;
  },
  // salas paradas há mais de 7 dias são apagadas
  async limpar() {
    await (await rest(`salas?atualizada_em=lt.${antes(7 * 864e5)}`, { method: "DELETE" })).body?.cancel();
  },
};

// O aviso só diz "mudou"; o jogo busca o estado aqui, então um aviso falso não engana ninguém.
async function avisar(canal: string, versao: number) {
  try {
    const r = await fetch(URL_BASE + "/realtime/v1/api/broadcast", {
      method: "POST",
      headers: H,
      body: JSON.stringify({ messages: [{ topic: "sala:" + canal, event: "mudou", payload: { versao } }] }),
    });
    if (!r.ok) console.error("aviso", r.status, await r.text());
    else await r.body?.cancel();
  } catch (x) {
    console.error("aviso", x);
  }
}

Deno.serve((req: Request) => atender(req, { banco, avisar, segredo: CHAVE }));
