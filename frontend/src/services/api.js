// src/services/api.js
// Central Axios-like fetch wrapper for all API calls.

const BASE_URL = "http://localhost:8000";

function getToken() {
  return localStorage.getItem("fl_token");
}

async function request(method, path, body = null) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${BASE_URL}${path}`, opts);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.detail || "API error");
  }
  return data;
}

export const api = {
  // Auth
  login:    (username, password)    => request("POST", "/auth/login",    { username, password }),
  register: (payload)               => request("POST", "/auth/register",  payload),
  me:       ()                      => request("GET",  "/auth/me"),

  // Federated
  getModel:   (includeWeights = false) => request("GET",  `/federated/model${includeWeights ? '?include_weights=true' : ''}`),
  uploadGrads: (body)  => request("POST", "/federated/upload",    body),
  aggregate:   ()      => request("POST", "/federated/aggregate"),
  flStatus:    ()      => request("GET",  "/federated/status"),

  // Predict
  predictImage: async (imageFile) => {
    const token = localStorage.getItem("fl_token");
    const formData = new FormData();
    formData.append("file", imageFile);

    const res = await fetch(`${BASE_URL}/predict/image`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}` },
      body: formData,
      // Do NOT set Content-Type — browser sets it automatically with boundary
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Prediction failed");
    return data;
  },
  predictionHistory: ()                       => request("GET",  "/predict/history"),
  localModelStatus:  ()                       => request("GET",  "/federated/local_model_status"),
  submitLocalModel:  ()                       => request("POST", "/federated/submit_local_model"),

  // Admin
  getHospitals:    ()           => request("GET",    "/admin/hospitals"),
  deactivateHosp:  (id)         => request("DELETE", `/admin/hospitals/${id}`),
  getRounds:       ()           => request("GET",    "/admin/rounds"),
  getStats:        ()           => request("GET",    "/admin/stats"),
  analyzeImage:    (d)          => request("POST",   "/image/analyze", d),
};
