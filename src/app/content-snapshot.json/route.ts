import { getLiveSnapshot } from "@/lib/content/load";

/* --------------------------------------------------------------------------
   /content-snapshot.json — which content snapshot this build serves
   ({ snapshotId, publishedAt, kind }), for Studio ONE to show what is live
   (WBS N5). The same id is in every page's <meta name="content-snapshot">.

   A static GET handler: prerendered once at build time into
   out/content-snapshot.json, so the static export keeps working (and on
   Vercel it is a prerendered file too). Nothing is computed per request.
   -------------------------------------------------------------------------- */

export const dynamic = "force-static";

export async function GET(): Promise<Response> {
    return Response.json(await getLiveSnapshot());
}
