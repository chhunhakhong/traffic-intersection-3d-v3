import { readFileSync } from "node:fs";

// GitHub Actions names the repository being built, so copies link to
// themselves. Local builds use the repository field in package.json.
const { repository } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const [owner, name] = (
  process.env.GITHUB_REPOSITORY ||
  repository.url.replace(/^.*github\.com\/|\.git$/g, "")
).split("/");
const host = owner.toLowerCase() + ".github.io";

// Credited in every copy. Leave this pointing at the original project.
export const original =
  "https://github.com/fraxinus1098/traffic-intersection-3d";
export const source = `https://github.com/${owner}/${name}`;
export const site =
  `https://${host}/` + (name.toLowerCase() === host ? "" : name + "/");
