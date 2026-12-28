// Edge Function "conta": perfil, partidas conferidas e ranking de vitórias.
// Publicar com verify_jwt = false: o login é conferido aqui, e "jogadores" atende também quem não tem conta.
import { atender } from "./servico.js";
import { bancoRest } from "./banco.js";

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
async function apagar(id: string) {
  const r = await fetch(URL_BASE + "/auth/v1/admin/users/" + id, { method: "DELETE", headers: H });
  if (!r.ok) throw new Error("apagar " + r.status);
  await r.body?.cancel();
}
// o próprio Supabase confere o login e diz quem é
async function usuario(req: Request) {
  const a = req.headers.get("authorization") || "";
  if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(a)) return null;
  const r = await fetch(URL_BASE + "/auth/v1/user", { headers: { apikey: CHAVE, Authorization: a } });
  if (!r.ok) { await r.body?.cancel(); if (r.status >= 500) throw new Error("login " + r.status); return null; }
  const u = await r.json();
  return u.id ? { id: u.id as string } : null;
}

Deno.serve((req: Request) => atender(req, { banco: bancoRest(rest, apagar), usuario }));
