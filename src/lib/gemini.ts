async function fetchWithRetry(url: string, options: RequestInit, retries = 3, backoff = 1000): Promise<Response> {
  try {
    const response = await fetch(url, options);
    // If the response is not ok (e.g., 500, 502, 503, 504), consider retrying
    // Note: We avoid retrying 429 (Quota Exceeded) to prevent making the situation worse
    if (!response.ok && retries > 0 && [500, 502, 503, 504].includes(response.status)) {
      await new Promise(resolve => setTimeout(resolve, backoff));
      return fetchWithRetry(url, options, retries - 1, backoff * 2);
    }
    return response;
  } catch (error) {
    if (retries > 0) {
      await new Promise(resolve => setTimeout(resolve, backoff));
      return fetchWithRetry(url, options, retries - 1, backoff * 2);
    }
    throw error;
  }
}

export async function generateScript(
  productDesc: string,
  productImages: string[],
  influencerImages: string[],
  visualStyle: string = 'Cinematic'
) {
  const response = await fetchWithRetry("/api/generate-script", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productDesc, productImages, influencerImages, visualStyle })
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Backend script generation failed");
  }
  return response.json();
}

export async function generateStoryboardFrame(
  visualDescription: string,
  aspectRatio: string = '9:16',
  style: string = 'Cinematic',
  influencerProfile?: string,
  influencerImage?: string,
  productImages?: string[],
  options?: {
    textOverlay?: string;
    proofRequirements?: string[];
    complianceNotes?: string;
    contentAngle?: string;
    productVisualProfile?: string;
  }
) {
  const response = await fetchWithRetry("/api/generate-storyboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      visualDescription,
      aspectRatio,
      style,
      influencerProfile,
      influencerImage,
      productImages,
      ...(options || {}),
    })
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Backend storyboard generation failed");
  }
  const data = await response.json();
  return data.imageUrl;
}

export async function generateInfluencerImage(prompt: string, aspectRatio: string = '1:1') {
  const response = await fetchWithRetry("/api/generate-persona-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, aspectRatio })
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Backend influencer image generation failed");
  }
  const data = await response.json();
  return data.imageUrl;
}

export async function generateVideoFromStoryboard(prompt: string, aspectRatio: string = '9:16', style: string = 'Cinematic', image?: string) {
  const response = await fetchWithRetry("/api/generate-video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, aspectRatio, style, ...(image ? { image } : {}) })
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Backend video generation failed");
  }
  const data = await response.json();
  if (data.done) return data;
  return { name: data.operationName, done: false };
}

export async function renderScenePlanFrame(scenePlanId: string) {
  const response = await fetchWithRetry(`/api/scene-plans/${scenePlanId}/render-frame`, {
    method: "POST",
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Backend scene frame render failed");
  }
  return response.json();
}

export async function renderScenePlanClip(scenePlanId: string) {
  const response = await fetchWithRetry(`/api/scene-plans/${scenePlanId}/render-clip`, {
    method: "POST",
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Backend scene clip render failed");
  }
  return response.json();
}

export async function pollRenderJobStatus(jobId: string) {
  const response = await fetchWithRetry(`/api/render-jobs/${jobId}/status`, { method: "GET" });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Backend render job polling failed");
  }
  return response.json();
}

export async function pollVideoOperation(operationId: string) {
  const response = await fetchWithRetry(`/api/poll-video/${operationId}`, { method: "GET" });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Backend polling failed");
  }
  return response.json();
}
