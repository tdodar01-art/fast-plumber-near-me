import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanWebsiteUrl, referralUrl } from "../src/lib/outbound-url";

test("strips third-party campaign tags but keeps real params", () => {
  assert.equal(
    cleanWebsiteUrl(
      "http://urbanplumbinginc.com/?utm_source=google&utm_medium=wix_google_business_profile&utm_campaign=1",
    ),
    "http://urbanplumbinginc.com/",
  );
  assert.equal(
    cleanWebsiteUrl("https://x.com/locations?id=7&gclid=abc&amp;utm_medium=gbp#top"),
    "https://x.com/locations?id=7",
  );
  assert.equal(cleanWebsiteUrl(null), null);
  assert.equal(cleanWebsiteUrl("not a url"), "not a url");
});

test("tags outbound links as a referral from this directory", () => {
  assert.equal(
    referralUrl("https://x.com/?utm_source=google&id=7"),
    "https://x.com/?id=7&utm_source=fastplumbernearme.com&utm_medium=referral",
  );
});
