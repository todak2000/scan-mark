import withSerwist from "@serwist/next";

const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
};

export default withSerwist({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
})(nextConfig);
