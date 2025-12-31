"use client";

import { useEffect } from "react";
import { datadogRum } from "@datadog/browser-rum";

const clientToken = process.env.NEXT_PUBLIC_DD_CLIENT_TOKEN || "";
const applicationId = process.env.NEXT_PUBLIC_DD_APP_ID || "";
const site = process.env.NEXT_PUBLIC_DD_SITE || "us5.datadoghq.com";
const service = process.env.NEXT_PUBLIC_DD_SERVICE || "compliance-web";

export function RumInit() {
  useEffect(() => {
    if (!clientToken || !applicationId) {
      console.warn("Datadog RUM not initialized: missing client token or app id");
      return;
    }

    datadogRum.init({
      applicationId,
      clientToken,
      site,
      service,
      env: process.env.NEXT_PUBLIC_DD_ENV || "dev",
      sampleRate: 100,
      sessionReplaySampleRate: 50,
      trackInteractions: true,
      trackFrustrations: true,
      defaultPrivacyLevel: "mask-user-input",
    });

    datadogRum.startSessionReplayRecording();
    console.log("Datadog RUM initialized");
  }, []);

  return null;
}

