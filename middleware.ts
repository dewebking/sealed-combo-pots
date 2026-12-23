export const config = {
  matcher: ["/pot/:path*", "/c/:path*"],
};

function isCrawler(request: Request): boolean {
  const agent = request.headers.get("user-agent") ?? "";
  return /bot|facebookexternalhit|twitterbot|slackbot|discordbot|whatsapp|linkedinbot|telegrambot|embedly|quora|pinterest/i.test(agent);
}

export default async function middleware(request: Request): Promise<Response | undefined> {
  if (!isCrawler(request)) return undefined;
  const url = new URL(request.url);
  url.pathname = `/api/meta${url.pathname}`;
  return fetch(url);
}
