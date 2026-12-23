import { describe, expect, it } from "vitest";

import {
  backup,
  cleartext,
  debugSignedRelease,
  debuggable,
  exportedComponents,
  mobileCandidates,
  mobileSafety,
  releaseBlocks,
  targetSdks,
  type MobileFile,
} from "@/lib/mobilesec";

const f = (kind: MobileFile["kind"], text: string, path = "x"): MobileFile => ({
  kind,
  text,
  path,
});

const paths = [
  "android/app/src/main/AndroidManifest.xml",
  "android/app/src/debug/AndroidManifest.xml",
  "android/app/src/canary/AndroidManifest.xml",
  "benchmark/src/main/AndroidManifest.xml",
  "android/app/src/main/res/xml/network_security_config.xml",
  "android/app/build.gradle",
  "android/build.gradle",
  "gradle/libs.versions.toml",
  "ios/App/Info.plist",
  "ios/App/App.entitlements",
  "ios/Pods/Foo/Info.plist",
  "node_modules/lib/android/src/main/AndroidManifest.xml",
  "example/android/app/src/main/AndroidManifest.xml",
  "README.md",
];

describe("finding mobile config files", () => {
  it("keeps the repo's own app files and skips debug, examples and dependencies", () => {
    const c = mobileCandidates(paths);
    expect(c.manifest).toEqual(["android/app/src/main/AndroidManifest.xml"]);
    expect(c.netconfig).toHaveLength(1);
    expect(c.gradle).toEqual([
      "android/build.gradle",
      "gradle/libs.versions.toml",
      "android/app/build.gradle",
    ]);
    expect(c.plist).toEqual(["ios/App/Info.plist"]);
    expect(c.entitlements).toHaveLength(1);
    expect(c.android).toBe(1);
    expect(c.ios).toBe(2);
  });
  it("ignores Gradle files when there is no Android app", () => {
    expect(mobileCandidates(["build.gradle", "src/Main.kt"]).gradle).toEqual([]);
  });
});

describe("reading the files", () => {
  it("cleartext everywhere vs some domains, comments ignored", () => {
    expect(cleartext(f("manifest", '<application android:usesCleartextTraffic="true">'))).toBe(
      "all",
    );
    expect(
      cleartext(f("manifest", '<!-- android:usesCleartextTraffic="true" --><application>')),
    ).toBe(null);
    expect(cleartext(f("netconfig", '<base-config cleartextTrafficPermitted="true"/>'))).toBe(
      "all",
    );
    expect(
      cleartext(
        f("netconfig", '<domain-config cleartextTrafficPermitted="true"><domain>10.0.2.2</domain>'),
      ),
    ).toBe("some");
    expect(cleartext(f("plist", "<key>NSAllowsArbitraryLoads</key>\n\t<true/>"))).toBe("all");
    expect(cleartext(f("plist", "<key>NSAllowsArbitraryLoads</key><false/>"))).toBe(null);
    expect(cleartext(f("plist", "<key>NSExceptionAllowsInsecureHTTPLoads</key><true/>"))).toBe(
      "some",
    );
  });
  it("release blocks, debug signing and debuggable", () => {
    const g = `android {
  signingConfigs { debug { storeFile file('debug.keystore') } }
  buildTypes {
    debug { signingConfig signingConfigs.debug; debuggable true }
    release {
      // Caution! In production, you need to generate your own keystore file.
      signingConfig signingConfigs.debug
      minifyEnabled enableProguardInReleaseBuilds
    }
  }
}`;
    expect(releaseBlocks(g)).toHaveLength(1);
    expect(debugSignedRelease(f("gradle", g))).toBe("only");
    const fb = `release { if (useReleaseKey) { signingConfig signingConfigs.release } else { signingConfig signingConfigs.debug } }`;
    expect(debugSignedRelease(f("gradle", fb))).toBe("fallback");
    expect(debuggable(f("gradle", g))).toBe(null);
    const kts = `buildTypes { getByName("release") { isDebuggable = true; signingConfig = signingConfigs.getByName("release") } }`;
    expect(debuggable(f("gradle", kts))).toBe("on");
    expect(debugSignedRelease(f("gradle", kts))).toBe(null);
    expect(debuggable(f("manifest", '<application android:debuggable="true">'))).toBe("on");
    expect(debuggable(f("entitlements", "<key>get-task-allow</key><true/>"))).toBe(
      "dev-entitlement",
    );
  });
  it("backup settings", () => {
    expect(backup(f("manifest", '<application android:allowBackup="false">'))).toBe("off");
    expect(
      backup(
        f(
          "manifest",
          '<application android:allowBackup="true" android:dataExtractionRules="@xml/rules">',
        ),
      ),
    ).toBe("rules");
    expect(backup(f("manifest", '<application android:allowBackup="true">'))).toBe("on");
    expect(backup(f("manifest", "<application>"))).toBe(null);
    expect(backup(f("manifest", "<manifest/>"))).toBe(null);
  });
  it("exported components without a permission, launcher left out", () => {
    const m = `<application>
  <activity android:name=".Main" android:exported="true">
    <intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter>
  </activity>
  <activity android:name=".Share" android:exported="true"><intent-filter/></activity>
  <service android:name=".S" android:exported="true" android:permission="x.BIND"/>
  <receiver android:name=".R" android:exported="false"/>
  <provider android:name=".P" android:exported="true"/>
</application>`;
    expect(exportedComponents(f("manifest", m))).toEqual({ other: 1, providers: 1 });
  });
  it("target API levels from Gradle, catalogs and the manifest", () => {
    expect(targetSdks(f("gradle", "targetSdkVersion 34"))).toEqual([34]);
    expect(targetSdks(f("gradle", "targetSdk = 36"))).toEqual([36]);
    expect(targetSdks(f("gradle", 'targetSdk = "35"'))).toEqual([35]);
    expect(targetSdks(f("gradle", "targetSdkVersion = 35\ncompileSdkVersion = 36"))).toEqual([35]);
    expect(targetSdks(f("gradle", "targetSdkVersion rootProject.ext.targetSdkVersion"))).toEqual(
      [],
    );
    expect(targetSdks(f("gradle", 'androidSdk-target = "37"\nandroidSdk-min = "24"'))).toEqual([
      37,
    ]);
    expect(targetSdks(f("manifest", '<uses-sdk android:targetSdkVersion="30"/>'))).toEqual([30]);
  });
});

describe("the panel", () => {
  it("doesn't apply without a mobile app, and opens nothing", () => {
    const r = mobileSafety({
      paths: ["src/index.ts"],
      truncated: false,
      files: [],
      candidates: mobileCandidates(["src/index.ts"]),
    });
    expect(r.applies).toBe(false);
    expect(r.checks.every((c) => c.state === "na")).toBe(true);
  });
  it("marks every check Not checked when the file list couldn't be read", () => {
    const r = mobileSafety({ paths: null, truncated: false, files: [], candidates: null });
    expect(r.checked).toBe(false);
    expect(r.checks.every((c) => c.state === "none")).toBe(true);
  });
  it("an iOS-only repo gets the Android checks as Doesn't apply", () => {
    const p = ["App/Info.plist"];
    const r = mobileSafety({
      paths: p,
      truncated: false,
      files: [f("plist", "<key>NSAllowsArbitraryLoads</key><true/>")],
      candidates: mobileCandidates(p),
    });
    const s = Object.fromEntries(r.checks.map((c) => [c.id, c.state]));
    expect(s).toEqual({
      cleartext: "review",
      debuggable: "good",
      backup: "na",
      exported: "na",
      "release-signing": "na",
      "target-sdk": "na",
    });
  });
  it("a React Native style app", () => {
    const p = [
      "android/app/src/main/AndroidManifest.xml",
      "android/app/build.gradle",
      "android/build.gradle",
    ];
    const r = mobileSafety({
      paths: p,
      truncated: false,
      candidates: mobileCandidates(p),
      files: [
        f(
          "manifest",
          '<application android:allowBackup="false"><activity android:exported="true"><category android:name="android.intent.category.LAUNCHER"/></activity></application>',
        ),
        f("gradle", "buildTypes { release { signingConfig signingConfigs.debug } }"),
        f("gradle", "ext { targetSdkVersion = 35 }"),
      ],
    });
    const s = Object.fromEntries(r.checks.map((c) => [c.id, c.state]));
    expect(s).toEqual({
      cleartext: "good",
      debuggable: "good",
      backup: "good",
      exported: "good",
      "release-signing": "review",
      "target-sdk": "partial",
    });
    expect(r.checks.find((c) => c.id === "target-sdk")!.detail).toContain("35");
  });
});
