// Edge Function "sala": partidas on-line por link, sem cadastro.
// Publicar com verify_jwt = false: a identidade do jogador é a chave secreta conferida em servico.js.
// ATENÇÃO: o Supabase conta na cota do mês até os pedidos recusados, então limite aqui dentro não protege a cota.
// Por isso o juiz passa a rodar na Cloudflare (cloudflare/online); esta função deve ser apagada depois da troca.
import { atender } from "./servico.js";
import { ligarSupabase } from "./banco.js";

const CHAVE: string = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ??
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const { banco, avisar } = ligarSupabase(Deno.env.get("SUPABASE_URL")!, CHAVE);

Deno.serve((req: Request) => atender(req, { banco, avisar, segredo: CHAVE }));
