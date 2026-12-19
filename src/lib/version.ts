import pkg from "../../package.json";

/**
 * The version of the system shown in the admin sidebar (spec decision 40): the `version` of
 * package.json, and on Vercel the first seven characters of the commit that was built.
 */
export const APP_VERSION = process.env.VERCEL_GIT_COMMIT_SHA
    ? `${pkg.version} (${process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7)})`
    : pkg.version;
