import { select, input, number } from "@inquirer/prompts";
import chalk from "chalk";
import path, { format } from "path";
import os from "os";
import fs from "fs";
import { createCanvas } from "canvas";

async function getWorkingDirectory() {
  const dirChoice = await select({
    message: "Where do you want to generate images?",
    choices: [
      { name: "Current Directory", value: "current" },
      { name: "Custom Directory", value: "custom" },
    ],
  });
  if (dirChoice === "current") {
    const cwd = process.cwd();
    if (!cwd || cwd.trim() === "") {
      throw new Error("Could not get current directory");
    }
    return cwd;
  }
  const customPath = await input({
    message: "Enter your desired directory path.",
    validate: (v) => {
      if (!v || v.trim() === "") return "Path cannot be empty";
      if (!fs.existsSync(path.resolve(v))) return "Path does not exist";
      return true;
    },
  });
  return path.resolve(customPath);
}

async function getParentFolder(workingDir) {
  if (!workingDir || workingDir.trim() === "") {
    throw new Error("Working directory is required");
  }

  const folderChoice = await select({
    message: "Parent folder name?",
    choices: [
      { name: "Default (seeds)", value: "default" },
      { name: "Custom name", value: "custom" },
    ],
  });

  let folderName = "seeds";

  if (folderChoice === "custom") {
    folderName = await input({
      message: "Enter parent folder name:",
      validate: (v) => {
        if (!v || v.trim() === "") return "Folder cannot be empty";
        return true;
      },
    });
  }

  const parentPath = path.join(workingDir, folderName.trim());

  if (!fs.existsSync(parentPath)) {
    fs.mkdirSync(parentPath, { recursive: true });
  }

  return parentPath;
}

async function getChildFolderConfig(parentPath) {
  if (!parentPath || parentPath.trim() === "") {
    throw new Error("Parent path is required");
  }

  const childCount = await number({
    message: "How many child folders to create?",
    default: 1,
    validate: (v) => {
      if (!v || v < 1) return "Must be at least 1";
      return true;
    },
  });

  const childNameChoice = await select({
    message: "Child folder naming?",
    choices: [
      { name: "Default (folder1, folder2...)", value: "default" },
      { name: "One base name (name1, name2...)", value: "base" },
      { name: "Name each folder individually", value: "individual" },
    ],
  });

  let folderNames = [];

  if (childNameChoice === "default") {
    for (let i = 1; i <= childCount; i++) {
      folderNames.push(`folder${i}`);
    }
  }

  if (childNameChoice === "base") {
    const baseName = await input({
      message: 'Enter base name (e.g "cat" -> cat1, cat2...)',
      validate: (v) => {
        if (!v || v.trim() === "") return "Cannot be empty";
        return true;
      },
    });
    for (let i = 1; i <= childCount; i++) {
      folderNames.push(`${baseName.trim()}${i}`);
    }
  }

  if (childNameChoice === "individual") {
    for (let i = 1; i <= childCount; i++) {
      const name = await input({
        message: `Folder ${i} of ${childCount} name:`,
        validate: (v) => {
          if (!v || v.trim() === "") return "Cannot be empty";
          return true;
        },
      });
      folderNames.push(name.trim());
    }
  }

  for (const name of folderNames) {
    const folderPath = path.join(parentPath, name);
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }
  }

  return {
    childCount,
    folderNames,
    parentPath,
  };
}

async function getImageCount(childConfig) {
  if (!childConfig || !childConfig.folderNames.length) {
    throw new Error("Child folder config is required");
  }

  const imageCountChoice = await select({
    message: "How many images per folder?",
    choices: [
      { name: "Default (7 images)", value: "default" },
      { name: "Custom count", value: "custom" },
    ],
  });

  let imageCount = 7;

  if (imageCountChoice === "custom") {
    imageCount = await number({
      message: "Enter image count per folder:",
      default: 7,
      validate: (v) => {
        if (!v || v < 1) return "Must be at least 1";
        return true;
      },
    });

    if (!imageCount || imageCount < 1) {
      imageCount = 7;
    }
  }

  return {
    ...childConfig,
    imageCount,
  };
}

async function getImageSize(imageConfig) {
  if (!imageConfig) {
    throw new Error("Image config is required");
  }

  const sizeChoice = await select({
    message: "Image size?",
    choices: [
      { name: "Default (800x600)", value: "default" },
      { name: "Custom", value: "custom" },
    ],
  });

  let width = 800;
  let height = 600;

  if (sizeChoice === "custom") {
    width = await number({
      message: "Enter image width (px):",
      default: 800,
      validate: (v) => {
        if (v === undefined || v === null || v === "")
          return "Cannot be empty - press Enter for default (800)";
        if (v < 1) return "Must be at least 1";
        return true;
      },
    });
    if (!width || width < 1) width = 800;

    height = await number({
      message: "Enter image height (px)",
      default: 600,
      validate: (v) => {
        if (v === undefined || v === null || v === "")
          return "Cannot be empty - press Enter for default (600)";
        if (v < 1) return "Must be at least 1";
        return true;
      },
    });
    if (!height || height < 1) height = 600;
  }
  return {
    ...imageConfig,
    width,
    height,
  };
}

async function getBgColor(sizeConfig) {
  if (!sizeConfig) {
    throw new Error("Size configured is required");
  }

  const bgChoice = await select({
    message: "Image background color?",
    choices: [
      { name: "Random (different per image)", value: "random" },
      { name: "Custom (same for all images)", value: "custom" },
    ],
  });

  let bgColor = "random";

  if (bgChoice === "custom") {
    bgColor = await input({
      message: "Enter background color (hex e.g #ff0000):",
      validate: (v) => {
        if (!v || v.trim() === "") return "Cannot be empty";
        if (!/^#[0-9A-Fa-f]{6}$/.test(v))
          return "Invalid hex color (e.g #ff0000)";
        return true;
      },
    });
  }
  return { ...sizeConfig, bgColor };
}

async function getImageText(colorConfig) {
  if (!colorConfig) {
    throw new Error("Color config is required");
  }

  const textChoice = await select({
    message: "Image text?",
    choices: [
      { name: "Default (folder name)", value: "default" },
      { name: "Custom", value: "custom" },
    ],
  });

  let imageText = "default";

  if (textChoice === "custom") {
    const customTextChoice = await select({
      message: "Custom text type?",
      choices: [
        { name: "Same text for all images", value: "same" },
        { name: "Different text per folder", value: "per-folder" },
      ],
    });

    if (customTextChoice === "same") {
      const baseText = await input({
        message:
          'Enter text for all images (number auto added e.g "Hello" -> "Hello 1, "Hello 2"):',
        validate: (v) => {
          if (!v || v.trim() === "") return "Cannot be empty";
          return true;
        },
      });
      imageText = { type: "same", base: baseText.trim() };
    }

    if (customTextChoice === "per-folder") {
      const folderTexts = {};
      for (const folderName of colorConfig.folderNames) {
        const text = await input({
          message: `Enter text for "${folderName}" (number auto added e.g "Dogs" -> "Dogs 1, "Dogs 2"):`,
          validate: (v) => {
            if (!v || v.trim() === "") return "Cannot be empty";
            return true;
          },
        });
        folderTexts[folderName] = text.trim();
      }
      imageText = { type: "per-folder", folders: folderTexts };
    }
    return { ...colorConfig, imageText };
  }
  return { ...colorConfig, imageText };
}

async function getTextColor(textConfig) {
  if (!textConfig) {
    throw new Error("Text config is required");
  }

  const textColorChoice = await select({
    message: "Image text color?",
    choices: [
      { name: "Auto (contrast based on bg color)", value: "auto" },
      { name: "Random", value: "random" },
      { name: "Custom", value: "custom" },
    ],
  });

  let textColor = "auto";

  if (textColorChoice === "random") {
    textColor = "random";
  }

  if (textColorChoice === "custom") {
    textColor = await input({
      message: "Enter text color (hex e.g #ff0000)",
      validate: (v) => {
        if (!v || v.trim() === "") return "Cannot be empty";
        if (!/^#[0-9A-Fa-f]{6}$/.test(v))
          return "Invalid hex color (e.g #ffffff)";
        return true;
      },
    });
  }
  return { ...textConfig, textColor };
}

async function getImageName(textColorConfig) {
  if (!textColorConfig) throw new Error("Text color config is required");

  const nameChoice = await select({
    message: "Image file naming?",
    choices: [
      { name: "Default (image1, image2...)", value: "default" },
      { name: "Match folder name (folder1_1, folder1_2...)", value: "folder" },
      { name: "Custom base name (name1, name2...)", value: "custom" },
    ],
  });

  let imageName = "default";

  if (nameChoice === "folder") {
    imageName = "folder";
  }

  if (nameChoice === "custom") {
    const baseName = await input({
      message: 'Enter base name for files (e.g "cat" -> cat1, cat2...):',
      validate: (v) => {
        if (!v || v.trim() === "") return "Cannot be empty";
        if (/[<>:"/\\|?*]/.test(v)) return "Name cannot invalid characters";
        return true;
      },
    });
    imageName = { type: "custom", base: baseName.trim() };
  }
  return { ...textColorConfig, imageName };
}

async function getImageFormat(nameConfig) {
  if (!nameConfig) throw new Error("Name config is required");

  const formatChoice = await select({
    message: "Image format",
    choices: [
      { name: "PNG (.png)", value: "png" },
      { name: "JPEG (.jpeg)", value: "jpeg" },
    ],
  });

  let quality = 100;

  if (formatChoice === "jpeg") {
    const qualityChoice = await select({
      message: "JPEG quality?",
      choices: [
        { name: "Default (90)", value: "default" },
        { name: "Custom", value: "custom" },
      ],
    });

    if (qualityChoice === "custom") {
      quality = await number({
        message: "Enter JPEG quality (1-100):",
        default: 90,
        validate: (v) => {
          if (v === undefined || v === null) return "Cannot be empty";
          if (v < 1 || v > 100) return "Must be between 1 an 100";
          return true;
        },
      });
      if (!quality || quality < 1) {
        quality = 90;
      } else {
        quality = 90;
      }
    }
  }

  return {
    ...nameConfig,
    format: formatChoice,
    quality,
  };
}

function randomHex() {
  return (
    "#" +
    Math.floor(Math.random() * 0xffffff)
      .toString(16)
      .padStart(6, "0")
  );
}

function contrastColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? "#000000" : "#ffffff";
}

function resolveFileName(imageName, folderName, index, format) {
  const ext = format === "jpeg" ? "jpg" : "png";
  if (imageName === "default") return `image${index}.${ext}`;
  if (imageName === "folder") return `${folderName}_${index}.${ext}`;
  if (imageName?.type === "custom") return `${imageName.base}${index}.${ext}`;
  return `image${index}.${ext}`;
}

function resolveText(imageText, folderName, index) {
  if (imageText === "default") return `${folderName} ${index}`;
  if (imageText?.type === "same") return `${imageText.base} ${index}`;
  if (imageText?.type === "per-folder")
    return `${imageText.folders[folderName]} ${index}`;
  return `${folderName} ${index}`;
}

async function generateImages(config) {
  const {
    parentPath,
    folderName,
    folderNames,
    imageCount,
    width,
    height,
    bgColor,
    imageText,
    imageName,
    format,
    quality,
    textColor,
  } = config;

  let totalGenerated = 0;

  console.log(chalk.cyan("\n Generating images...\n"));

  for (const folderName of folderNames) {
    const folderPath = path.join(parentPath, folderName);
    console.log(chalk.yellow(`${folderName}`));

    for (let i = 1; i <= imageCount; i++) {
      const bg = bgColor === "random" ? randomHex() : bgColor;
      const tc =
        textColor === "auto"
          ? contrastColor(bg)
          : textColor === "random"
            ? randomHex()
            : textColor;
      const label = resolveText(imageText, folderName, i);
      const fileName = resolveFileName(imageName, folderName, i, format);
      const filePath = path.join(folderPath, fileName);

      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const fontSize = Math.max(16, Math.min(width, height) / 10);
      ctx.fillStyle = tc;
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, width / 2, height / 2);

      const buffer =
        format === "jpeg"
          ? canvas.toBuffer("image/jpeg", { quality: quality / 100 })
          : canvas.toBuffer("image/png");

      fs.writeFileSync(filePath, buffer);
      totalGenerated++;
      console.log(chalk.green(` ${fileName}`) + chalk.gray(`(${bg})`));
    }
  }
  console.log(
    chalk.bold.cyan(
      `\n Done! ${totalGenerated} image${totalGenerated !== 1 ? "s" : ""} generated across ${folderNames.length} folder${folderNames.length !== 1 ? "s" : ""}.`,
    ),
  );
  console.log(chalk.gray(`Output: ${parentPath}\n`));
}

const workingDir = await getWorkingDirectory();
const parentPath = await getParentFolder(workingDir);
const childConfig = await getChildFolderConfig(parentPath);
const imageConfig = await getImageCount(childConfig);
const sizeConfig = await getImageSize(imageConfig);
const colorConfig = await getBgColor(sizeConfig);
const textConfig = await getImageText(colorConfig);
const textColorConfig = await getTextColor(textConfig);
const nameConfig = await getImageName(textColorConfig);
const formatConfig = await getImageFormat(nameConfig);

await generateImages(formatConfig);
