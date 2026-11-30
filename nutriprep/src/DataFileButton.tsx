import { useEffect, useRef, useState } from "react";
import { buildPlannerRecipes, savePlannerRecipes } from "./plannerRecipes";

const KEYS = ["favoriteRecipes", "customRecipes", "mealPlan"] as const;

type Handle = {
    getFile(): Promise<File>;
    createWritable(): Promise<{
        write(data: string): Promise<void>;
        close(): Promise<void>;
    }>;
    queryPermission(o: { mode: "readwrite" }): Promise<string>;
    requestPermission(o: { mode: "readwrite" }): Promise<string>;
};

type PickerWindow = {
    showSaveFilePicker?: (o: object) => Promise<Handle>;
};

// ---------- remember the chosen file between visits (IndexedDB) ----------

function openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open("recipeApp", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("handles");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

async function saveHandle(h: Handle): Promise<void> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction("handles", "readwrite");
        tx.objectStore("handles").put(h, "file");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

async function loadHandle(): Promise<Handle | null> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const req = db.transaction("handles").objectStore("handles").get("file");
        req.onsuccess = () => resolve((req.result as Handle) ?? null);
        req.onerror = () => reject(req.error);
    });
}

// ---------- localStorage <-> text ----------

// the three saved things, as one JSON text
function snapshot(): string {
    const data: Record<string, unknown> = {};
    for (const k of KEYS) {
        const empty = k === "mealPlan" ? {} : [];
        try {
            data[k] = JSON.parse(localStorage.getItem(k) ?? "null") ?? empty;
        } catch {
            data[k] = empty;
        }
    }
    return JSON.stringify(data, null, 2);
}

// copy the file's contents into localStorage (throws if the JSON is broken)
function applyToStorage(text: string) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("data.json must be an object");
    }
    for (const k of KEYS) {
        if (k in parsed) localStorage.setItem(k, JSON.stringify(parsed[k]));
    }
    // rebuild the calendar's search list from the new data
    const favs = Array.isArray(parsed.favoriteRecipes) ? parsed.favoriteRecipes : [];
    const mine = Array.isArray(parsed.customRecipes) ? parsed.customRecipes : [];
    savePlannerRecipes(buildPlannerRecipes(favs, mine));
}

// ---------- reading and writing the file ----------

let lastWritten = ""; // so we only write when something actually changed

async function writeFile(h: Handle) {
    const text = snapshot();
    if (text === lastWritten) return;
    const w = await h.createWritable();
    await w.write(text);
    await w.close();
    lastWritten = text;
}

// file wins: if it has content, load it; if it's empty, fill it from the app
async function syncFromFile(h: Handle) {
    const text = await (await h.getFile()).text();
    if (text.trim()) {
        const before = snapshot();
        applyToStorage(text);
        if (snapshot() !== before) {
            window.location.reload(); // pages re-read the new data
            return;
        }
        lastWritten = snapshot();
    } else {
        await writeFile(h);
    }
}

// ---------- the button ----------

export default function DataFileButton() {
    const handle = useRef<Handle | null>(null);
    const [connected, setConnected] = useState(false);
    const [status, setStatus] = useState("data.json: not connected");

    // on page open: if we already have permission, reconnect automatically
    useEffect(() => {
        loadHandle()
            .then(async (h) => {
                if (!h) return;
                handle.current = h;
                setStatus("data.json: click to reconnect");
                if ((await h.queryPermission({ mode: "readwrite" })) === "granted") {
                    await syncFromFile(h);
                    setConnected(true);
                    setStatus("data.json: saving automatically");
                }
            })
            .catch(() => setStatus("data.json: could not read the file (is the JSON valid?)"));
    }, []);

    // while connected, check every 2 seconds and write if anything changed
    useEffect(() => {
        if (!connected) return;
        const id = setInterval(() => {
            if (handle.current) {
                writeFile(handle.current).catch(() =>
                    setStatus("data.json: save failed, click to reconnect")
                );
            }
        }, 2000);
        return () => clearInterval(id);
    }, [connected]);

    async function connect() {
        setStatus("data.json: working...");
        try {
            let h = handle.current;

            if (h) {
                const answer = await h.requestPermission({ mode: "readwrite" });
                if (answer !== "granted") {
                    // saved file no longer usable: forget it, next click opens the picker
                    handle.current = null;
                    setStatus(`data.json: permission was "${answer}". Click again to pick the file.`);
                    return;
                }
            } else {
                const w = window as unknown as PickerWindow;
                if (!w.showSaveFilePicker) {
                    setStatus("data.json: needs Chrome or Edge");
                    return;
                }
                h = await w.showSaveFilePicker({
                    suggestedName: "data.json",
                    types: [{ description: "JSON", accept: { "application/json": [".json"] } }],
                });
                handle.current = h;
                await saveHandle(h);
            }

            await syncFromFile(h);
            setConnected(true);
            setStatus("data.json: saving automatically");
        } catch (err) {
            console.error(err);
            setStatus(
                "data.json: " + (err instanceof Error ? `${err.name}: ${err.message}` : "failed")
            );
        }
    }

    return (
        <div style={{ padding: "6px 12px", fontSize: 14 }}>
            <button type="button" onClick={connect} disabled={connected}>
                {connected ? "Connected" : "Connect data.json"}
            </button>{" "}
            <span>{status}</span>
        </div>
    );
}