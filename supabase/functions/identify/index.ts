import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: cors })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: officer } = await db.rpc('is_officer')
    if (!officer) return reply({ error: 'Officers only' }, 403)

    const image = (await req.formData()).get('image')
    if (!(image instanceof File) || image.size > 5_000_000) return reply({ error: 'Send one image under 5 MB' }, 400)

    const form = new FormData()
    form.append('images', image)
    form.append('organs', 'auto')
    const res = await fetch(`https://my-api.plantnet.org/v2/identify/all?nb-results=3&api-key=${Deno.env.get('PLANTNET_KEY')}`,
      { method: 'POST', body: form })
    if (res.status === 404) return reply({ results: [] })
    if (!res.ok) return reply({ error: `Pl@ntNet error ${res.status}` }, 502)
    const data = await res.json()
    return reply({ results: data.results.slice(0, 3).map((r: any) => ({
      name: r.species.scientificNameWithoutAuthor, score: r.score })) })
  } catch (e) {
    return reply({ error: (e as Error).message }, 500)
  }
})
