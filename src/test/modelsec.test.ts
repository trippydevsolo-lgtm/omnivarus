import { describe, expect, it } from "vitest";

import { modelCandidates, modelSafety, sourceHits } from "@/lib/modelsec";

const state = (r: ReturnType<typeof modelSafety>, id: string) =>
  r.checks.find((c) => c.id === id)?.state;

describe("model and data files", () => {
  it("counts pickle-based, safer-format files and notebooks outside tests", () => {
    const c = modelCandidates([
      "models/clf.pkl",
      "weights/pytorch_model.bin",
      "ckpt/last.ckpt",
      "model.safetensors",
      "export/model.onnx",
      "notebooks/explore.ipynb",
      "tests/fixtures/tiny.pkl",
      ".venv/lib/x.pkl",
      "src/infer.py",
      "src/__init__.py",
    ]);
    expect(c.pickleFiles).toBe(3);
    expect(c.safeFiles).toBe(2);
    expect(c.notebooks).toBe(1);
    expect(c.source).toEqual(["src/infer.py"]);
  });

  it("reads the loader calls that unpickle and ignores comments", () => {
    const h = sourceHits(`import torch, pickle
# torch.load("x")
"""pickle.load(f)"""
a = torch.load(path)
b = torch.load(path, map_location="cpu", weights_only=True)
c = pickle.load(open("m.pkl", "rb"))
d = np.load("x.npy", allow_pickle=True)
m = AutoModel.from_pretrained(name, trust_remote_code=True)
`);
    expect(h).toEqual({
      ml: true,
      pickleLoads: 1,
      torchUnsafe: 1,
      torchSafe: 1,
      numpyPickle: 1,
      remoteCode: 1,
    });
  });

  it("marks patterns to review and good evidence", () => {
    const paths = ["m.pkl", "m.safetensors", "load.py"];
    const r = modelSafety({
      paths,
      truncated: false,
      candidates: modelCandidates(paths),
      sources: ["import torch\nx = torch.load(p, weights_only=True)\n"],
    });
    expect(r.applies).toBe(true);
    expect(state(r, "pickle-files")).toBe("review");
    expect(state(r, "safe-formats")).toBe("good");
    expect(state(r, "unsafe-loads")).toBe("good");
    expect(state(r, "remote-code")).toBe("none");
  });

  it("doesn't apply to a plain Python web app", () => {
    const paths = ["app.py", "views.py"];
    const r = modelSafety({
      paths,
      truncated: false,
      candidates: modelCandidates(paths),
      sources: ["from flask import Flask\n"],
    });
    expect(r.applies).toBe(false);
    expect(r.checks.every((c) => c.state === "na")).toBe(true);
  });

  it("says when the file list couldn't be read", () => {
    const r = modelSafety({ paths: null, truncated: false, candidates: null, sources: [] });
    expect(r.checked).toBe(false);
  });
});
