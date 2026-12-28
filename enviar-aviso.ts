import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const segredo = Deno.env.get("PUSH_SEGREDO");
  if (!segredo || req.headers.get("x-segredo") !== segredo) return new Response("não autorizado", { status: 401 });
  const { record } = await req.json();
  webpush.setVapidDetails("https://prinsuniverse.github.io", Deno.env.get("VAPID_PUBLICA")!, Deno.env.get("VAPID_PRIVADA")!);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await db.from("push_aparelhos").select("endpoint,dados").eq("user_id", record.recipient_id);
  if (error) return new Response(error.message, { status: 500 });
  const aviso = JSON.stringify({ id: record.id, title: record.title, body: record.body });
  await Promise.all((data ?? []).map((a) => webpush.sendNotification(a.dados, aviso).catch(async (e) => {
    // aparelho que cancelou os avisos é removido
    if (e.statusCode === 404 || e.statusCode === 410) await db.from("push_aparelhos").delete().eq("endpoint", a.endpoint);
    else console.error(e.statusCode, e.body);
  })));
  return new Response("ok");
});
