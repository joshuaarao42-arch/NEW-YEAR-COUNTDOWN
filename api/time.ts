/** The current time in milliseconds, for correcting visitors' device clocks. */
export function GET() {
  return new Response(String(Date.now()), {
    headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store, max-age=0', 'CDN-Cache-Control': 'no-store' },
  })
}
