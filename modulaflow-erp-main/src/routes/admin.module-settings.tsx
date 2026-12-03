import { useEffect, useState } from "react";

import { ADMIN_API as API, adminFetch } from "@/lib/adminApi";

type ModuleItem = {
  id: number;
  name: string;
  description: string;
  enabled: boolean;
};

function authHeaders(): Record<string, string> {
  const token =
    localStorage.getItem("token") ??
    localStorage.getItem("authToken") ??
    localStorage.getItem("accessToken");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path: string, options: RequestInit = {}) {
  const res = await adminFetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

function ModuleSettingsPage() {
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState<number | null>(null);

  const load = async () => {
    try {
      setError("");
      setModules(await request("/module-settings"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load modules.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleModule = async (item: ModuleItem) => {
    const next = !item.enabled;
    setSavingId(item.id);
    setError("");
    setModules((list) =>
      list.map((m) => (m.id === item.id ? { ...m, enabled: next } : m))
    );
    try {
      await request(`/module-settings/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: next }),
      });
      window.dispatchEvent(new Event("modules-changed"));
    } catch (e) {
      setModules((list) =>
        list.map((m) => (m.id === item.id ? { ...m, enabled: item.enabled } : m))
      );
      setError(e instanceof Error ? e.message : "Failed to update module.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-3 text-sm text-muted-foreground">
          Admin &nbsp;â€º&nbsp; Module Settings
        </div>
        <h1 className="text-2xl font-semibold">Module Settings</h1>
        <p className="text-muted-foreground">
          Configure and manage ERP modules. Enable or disable modules as per your business needs.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-muted-foreground">Loading modules...</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((module) => (
            <div key={module.id} className="rounded-lg border p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-semibold">{module.name}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {module.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={savingId === module.id}
                  onClick={() => toggleModule(module)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-60 ${
                    module.enabled ? "bg-green-500" : "bg-gray-300"
                  }`}
                >
                  <span
                    className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
                      module.enabled ? "left-6" : "left-1"
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                className="mt-4 rounded-md border px-3 py-2 text-sm hover:bg-muted"
              >
                Configure â†’
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ModuleSettingsPage;
