import { execSync } from "child_process";
import fs from "fs";
import path from "path";


const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  const envConfig = fs.readFileSync(envPath, "utf-8").split("\n");
  for (const line of envConfig) {
    if (line.trim() && !line.startsWith("#")) {
      const splitIndex = line.indexOf("=");
      if (splitIndex !== -1) {
        const key = line.substring(0, splitIndex).trim();
        let value = line.substring(splitIndex + 1).trim();
        if (value.startsWith('"') && value.endsWith('"')) {
          value = value.substring(1, value.length - 1);
        }
        process.env[key] = value;
      }
    }
  }
}

try {
  console.log("Building Tauri with injected Private Key...");
  execSync("bun run tauri build", { stdio: "inherit", env: process.env });
} catch (error) {
  process.exit(1);
}
