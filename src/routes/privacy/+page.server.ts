import * as env from "$app/env/public";
import buildServices from "virtual:privacy-services";
import { loadSiteConfig } from "$lib/site-config";
import { withRuntime } from "$lib/privacy/services";
import { PRIVACY_POLICY_DRAFT } from "$lib/privacy/policy";
import type { PageServerLoad } from "./$types";
import { SITE_NAME } from "$lib/seo";

export const prerender = false;

export const load: PageServerLoad = () => {
  const values = loadSiteConfig().privacy ?? {};
  return {
    title: "Privacy Policy",
    // A code route has no Prismic meta fields, and the site default
    // (DEFAULT_DESCRIPTION) is not about this page, so /privacy needs its own.
    // Taken from the page's opening paragraph, so it claims nothing the policy
    // does not say.
    // tests/smoke/titles-meta.spec.ts (P1-160).
    meta_description: `What information the ${SITE_NAME} website collects, why, who else receives it, and some of the choices you have.`,
    noindex: PRIVACY_POLICY_DRAFT,
    privacy: {
      legalName: values.legalName,
      contactEmail: values.contactEmail,
      effectiveDate: values.effectiveDate,
      draft: PRIVACY_POLICY_DRAFT,
      services: withRuntime(buildServices, { turnstileSiteKey: env.PUBLIC_TURNSTILE_SITE_KEY }),
    },
  };
};
