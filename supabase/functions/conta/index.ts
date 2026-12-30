// Edge Function "conta": perfil, partidas conferidas e ranking de vitórias.
// Publicar com verify_jwt = false: o login é conferido aqui, e "jogadores" atende também quem não tem conta.
import { atender } from "./servico.js";
import { bancoRest, loginRest } from "./banco.js";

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
const { apagar, usuario } = loginRest(URL_BASE, CHAVE);

Deno.serve((req: Request) => atender(req, { banco: bancoRest(rest, apagar), usuario }));
