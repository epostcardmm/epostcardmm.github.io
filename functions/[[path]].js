export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathParts = url.pathname.split("/").filter(Boolean);

  // 1. ပင်မစာမျက်နှာ (/) ဖြစ်သော်လည်း ?id= သို့မဟုတ် ?demo= ပါနေလျှင် view.html ဖြင့် ဖွင့်ပေးမည်
  if (pathParts.length === 0) {
    if (url.searchParams.has("id") || url.searchParams.has("demo")) {
      const viewUrl = new URL("/view.html" + url.search, url.origin);
      return context.env.ASSETS.fetch(viewUrl);
    }
    return context.next();
  }

  const firstSegment = decodeURIComponent(pathParts[0]).trim();
  const lastSegment = decodeURIComponent(pathParts[pathParts.length - 1]).trim();

  // Static ဖိုင်အစစ်များ (index.html, view.html, preview.jpg စသည်) ကို မူလအတိုင်း လွှတ်ပေးမည်
  const staticFiles = ["index.html", "view.html", "preview.jpg", "favicon.ico", "404"];
  if (staticFiles.includes(lastSegment.toLowerCase()) || lastSegment.includes(".")) {
    return context.next();
  }

  // 2. Link အဟောင်း/အသစ် အားလုံးမှ ID ကို ရှာဖွေယူမည် (ဥပမာ: /7k9x2m4q, /proj_xxx, /love/proj_xxx)
  const slug = (url.searchParams.get("id") || lastSegment || "").trim();
  const isPreview = url.searchParams.get("preview") === "1";

  if (slug) {
    const firebaseProjectId = "epostcards-f6ee2";
    const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/user_projects/${encodeURIComponent(slug)}`;

    try {
      const res = await fetch(firestoreUrl);
      if (res.ok) {
        const data = await res.json();
        const fields = data.fields || {};
        const status = fields.status?.stringValue || "pending";
        const html = fields.html?.stringValue || "";

        if ((status === "approved" || isPreview) && html) {
          return new Response(html, {
            status: 200,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "public, max-age=60"
            }
          });
        }
      }
    } catch (err) {}
  }

  // 3. Pending သို့မဟုတ် တခြား Link များအတွက် view.html ကို ဖွင့်ပေးမည်
  const viewUrl = new URL("/view.html" + url.search, url.origin);
  return context.env.ASSETS.fetch(viewUrl);
}
