export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathParts = url.pathname.split("/").filter(Boolean);

  const staticPaths = ["index", "index.html", "view", "view.html", "preview.jpg", "favicon.ico", "404", "404.html"];
  const lastSegment = decodeURIComponent(pathParts[pathParts.length - 1] || "").trim();

  // 1. ပင်မစာမျက်နှာ (/) သို့မဟုတ် /view, /view.html ဖြစ်ပါက Function ထဲ ထပ်မဝင်စေဘဲ မူလဖိုင်အတိုင်း ဖွင့်ပေးမည်
  if (
    pathParts.length === 0 ||
    staticPaths.includes(lastSegment.toLowerCase()) ||
    lastSegment.includes(".")
  ) {
    return context.next();
  }

  // 2. Short Link များ (/7k9x2m4q, /proj_xxx စသည်) မှ ID ကို ဖတ်ယူမည်
  const slug = (url.searchParams.get("id") || lastSegment).trim();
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

  // 3. Pending သို့မဟုတ် မတွေ့သည့် Link များအတွက် view.html ကို Redirect Loop မဖြစ်စေဘဲ ဖွင့်ပေးမည်
  try {
    const viewUrl = new URL("/view.html", url.origin);
    return await context.env.ASSETS.fetch(viewUrl);
  } catch (e) {
    return context.next();
  }
}
