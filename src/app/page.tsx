"use client";
import { useState } from "react";

export default function Home() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<any>(null);

  const analyze = async () => {
    const res = await fetch("/api/analyze", {
      method: "POST",
      body: JSON.stringify({ prompt: `Analyze this: ${text}` }),
    });
    setResult(await res.json());
  };

  return (
    <div className="p-8">
      <textarea value={text} onChange={(e) => setText(e.target.value)} className="border p-2 w-full" />
      <button onClick={analyze} className="bg-black text-white p-2 mt-2">Analyze</button>
      {result && <pre className="mt-4">{JSON.stringify(result, null, 2)}</pre>}
    </div>
  );
}
