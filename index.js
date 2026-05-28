import { select, input } from "@inquirer/prompts";
import chalk from "chalk";
import path from "path";
import os from "os";
import fs from "fs";

async function getWorkingDirectory() {
  const dirChoice = await select({
    message: "Where do you want to generate images?",
    choices: [
      { name: "Current Directory", value: "current" },
      { name: "Custom Directory", value: "custom" },
    ],
  });

  if (dirChoice === "current") {
    console.log(chalk.green(`Using current directory: ${process.cwd()}`));
    return process.cwd();
  }

  const customPath = await input({
    message: "Enter your desired directory path.",
    validate: (value) => {
      if (fs.existsSync(path.resolve(value))) {
        return true;
      } else {
        return "Directory does not exist. Please enter a valid path.";
      }
    },
  });

  console.log(chalk.green(`Using custom directory: ${customPath}`));
  return path.resolve(customPath);
}

const workingDir = await getWorkingDirectory();
const parentPath = await getParentFolder(workingDir);

async function getParentFolder(workingDir) {
  const folderChoice = await select({
    message: "Parent folder name?",
    choices: [
      { name: "Default (seeds)", value: "default" },
      { name: "Custom name", value: "custom" },
    ],
  });

  let folderName;

  if (folderChoice === "default") {
    folderName = "seeds";
    console.log(chalk.green(`Using default folder name: ${folderName}`));
  } else {
    folderName = await input({
      message: "Enter parent folder name:",
      validate: (value) => {
        if (value.trim() === "") {
          return "Folder name cannot be empty.";
        }
        return true;
      },
    });
  }

  const parentPath = path.join(workingDir, folderName);

  if (!fs.existsSync(parentPath)) {
    fs.mkdirSync(parentPath, { recursive: true });
  }

  console.log(chalk.green(`Parent folder set to: ${parentPath}`));
  return parentPath;
}
