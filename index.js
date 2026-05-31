#!/usr/bin/env node
import { select, input, number } from "@inquirer/prompts";
import chalk from "chalk";
import path, { format } from "path";
import os from "os";
import fs from "fs";
import { createCanvas } from "canvas";

async function askSelect(message, choices) {
  return await select({ message, choices });
}

async function askInput(message, validateFn) {
  return await input({ message, validate: validateFn });
}

async function askNumber(message, defaultVal, min, max) {
  return await number({
    message,
    default: defaultVal,
    validate: (v) => {
      if (v === undefined || v === null) return "Cannot be empty";
      if (min !== undefined && v < min) return `Must be at least ${min}`;
      if (max !== undefined && v > max) return `Must be at least ${max}`;
      return true;
    },
  });
}

async function askDefaultOrCustom(message, defaultLabel) {
  return await askSelect(message, [
    { name: `Default (${defaultLabel})`, value: "default" },
    { name: "Custom", value: "custom" },
  ]);
}

function validateHex(v) {
  if (!v || v.trim() === "") return "Cannot be empty";
  if (!/^#[0-9A-Fa-f]{6}$/.test(v)) return "Invalid hex (e.g #ff0000)";
  return true;
}

function validateNotEmpty(v) {
  if (!v || v.trim() === "") return "Cannot be empty";
  return true;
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
  const ext = format === "jpeg" || format === "jpg" ? "jpg" : format;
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

function applyBackground(ctx, bgColor, width, height) {
  if (bgColor.type === "solid") {
    ctx.fillStyle = bgColor.value;
    ctx.fillRect(0, 0, width, height);
  }

  if (bgColor.type === "gradient") {
    let gradient;
    if (bgColor.direction === "horizontal") {
      gradient = ctx.createLinearGradient(0, 0, width, 0);
    } else if (bgColor.direction === "vertical") {
      gradient = ctx.createLinearGradient(0, 0, 0, height);
    } else {
      gradient = ctx.createLinearGradient(0, 0, width, height);
    }
    gradient.addColorStop(0, bgColor.from);
    gradient.addColorStop(1, bgColor.to);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
}

async function collectAllInputs() {
  // 1. Working Directory
  const dirChoice = await askSelect("Where do you want to generate images?", [
    { name: "Current Directory", value: "current" },
    { name: "Custom Directory", value: "custom" },
  ]);

  let workingDir;
  if (dirChoice === "current") {
    workingDir = process.cwd();
  } else {
    const customPath = await askInput(
      "Enter your desired directory path:",
      (v) => {
        if (!v || v.trim() === "") return "Cannot be empty";
        if (!fs.existsSync(path.resolve(v))) return "Path does not exist";
        return true;
      },
    );
    workingDir = path.resolve(customPath);
  }

  // 2. Parent Folder
  const parentFolderChoice = await askDefaultOrCustom(
    "Parent folder name?",
    "seeds",
  );
  let parentFolderName = "seeds";
  if (parentFolderChoice === "custom") {
    parentFolderName = await askInput(
      "Enter parent folder name:",
      validateNotEmpty,
    );
  }
  const parentPath = path.join(workingDir, parentFolderName.trim());
  if (!fs.existsSync(parentPath)) fs.mkdirSync(parentPath, { recursive: true });

  // 3. Child Folders
  const childCount = await askNumber("How many child folders to create?", 1, 1);

  const childNameChoice = await askSelect("Child folder naming?", [
    { name: "Default (folder1, folder2...)", value: "default" },
    { name: "One base name (name1, name2...)", value: "base" },
    { name: "Name each folder individually", value: "individual" },
  ]);

  let folderNames = [];
  if (childNameChoice === "default") {
    for (let i = 1; i <= childCount; i++) folderNames.push(`folder${i}`);
  }
  if (childNameChoice === "base") {
    const baseName = await askInput(
      'Enter base name (e.g "cat" → cat1, cat2...):',
      validateNotEmpty,
    );
    for (let i = 1; i <= childCount; i++)
      folderNames.push(`${baseName.trim()}${i}`);
  }
  if (childNameChoice === "individual") {
    for (let i = 1; i <= childCount; i++) {
      const name = await askInput(
        `Folder ${i} of ${childCount} name:`,
        validateNotEmpty,
      );
      folderNames.push(name.trim());
    }
  }
  for (const name of folderNames) {
    const fp = path.join(parentPath, name);
    if (!fs.existsSync(fp)) fs.mkdirSync(fp, { recursive: true });
  }

  // 4. Image Count
  const imageCountChoice = await askDefaultOrCustom(
    "Images per folder?",
    "10 images",
  );
  let imageCount = 10;
  if (imageCountChoice === "custom") {
    imageCount = await askNumber("Enter image count per folder:", 10, 1);
    if (!imageCount || imageCount < 1) imageCount = 10;
  }

  // 5. Image Size
  const sizeChoice = await askDefaultOrCustom("Image size?", "800 x 600");
  let width = 800,
    height = 600;
  if (sizeChoice === "custom") {
    width = await askNumber("Enter image width (px):", 800, 1);
    height = await askNumber("Enter image height (px):", 600, 1);
    if (!width || width < 1) width = 800;
    if (!height || height < 1) height = 600;
  }

  // 6. Background Color
  const bgChoice = await askSelect("Image background color?", [
    { name: "Random solid color", value: "random" },
    { name: "Custom solid color", value: "custom" },
    { name: "Random gradient", value: "gradient-random" },
    { name: "Custom gradient", value: "gradient-custom" },
  ]);

  let bgColor;
  if (bgChoice === "random") {
    bgColor = { type: "solid", value: "random" };
  }
  if (bgChoice === "custom") {
    const hex = await askInput(
      "Enter background color (hex e.g #ff0000):",
      validateHex,
    );
    bgColor = { type: "solid", value: hex };
  }
  if (bgChoice === "gradient-random") {
    bgColor = {
      type: "gradient",
      from: "random",
      to: "random",
      direction: "horizontal",
    };
  }
  if (bgChoice === "gradient-custom") {
    const from = await askInput(
      "Enter gradient start color (hex):",
      validateHex,
    );
    const to = await askInput("Enter gradient end color (hex):", validateHex);
    const direction = await askSelect("Gradient direction?", [
      { name: "Left to Right", value: "horizontal" },
      { name: "Top to Bottom", value: "vertical" },
      { name: "Diagonal", value: "diagonal" },
    ]);
    bgColor = { type: "gradient", from, to, direction };
  }

  // 7. Image Text
  const textChoice = await askDefaultOrCustom("Image text?", "folder name");
  let imageText = "default";
  if (textChoice === "custom") {
    const customTextChoice = await askSelect("Custom text type?", [
      { name: "Same text for all images", value: "same" },
      { name: "Different text per folder", value: "per-folder" },
    ]);
    if (customTextChoice === "same") {
      const baseText = await askInput(
        'Enter text (number auto added e.g "Hello" → "Hello 1"):',
        validateNotEmpty,
      );
      imageText = { type: "same", base: baseText.trim() };
    }
    if (customTextChoice === "per-folder") {
      const folderTexts = {};
      for (const folderName of folderNames) {
        const text = await askInput(
          `Enter text for "${folderName}" (number auto added):`,
          validateNotEmpty,
        );
        folderTexts[folderName] = text.trim();
      }
      imageText = { type: "per-folder", folders: folderTexts };
    }
  }

  // 8. Text Color
  const textColorChoice = await askSelect("Image text color?", [
    { name: "Auto (contrast based on bg)", value: "auto" },
    { name: "Random", value: "random" },
    { name: "Custom", value: "custom" },
  ]);
  let textColor = "auto";
  if (textColorChoice === "custom") {
    textColor = await askInput(
      "Enter text color (hex e.g #ffffff):",
      validateHex,
    );
  }
  if (textColorChoice === "random") textColor = "random";

  // 9. Image Name
  const nameChoice = await askSelect("Image file naming?", [
    { name: "Default (image1, image2...)", value: "default" },
    { name: "Match folder name (folder1_1, folder1_2...)", value: "folder" },
    { name: "Custom base name (name1, name2...)", value: "custom" },
  ]);
  let imageName = "default";
  if (nameChoice === "folder") imageName = "folder";
  if (nameChoice === "custom") {
    const baseName = await askInput(
      'Enter base name for files (e.g "cat" → cat1, cat2...):',
      (v) => {
        if (!v || v.trim() === "") return "Cannot be empty";
        if (/[<>:"/\\|?*]/.test(v)) return "Name contains invalid characters";
        return true;
      },
    );
    imageName = { type: "custom", base: baseName.trim() };
  }

  // 10. Image Format + Quality
  const formatChoice = await askSelect("Image format?", [
    { name: "PNG (.png)", value: "png" },
    { name: "JPG (.jpg)", value: "jpg" },
    { name: "JPEG (.jpeg)", value: "jpeg" },
    { name: "WEBP (.webp)", value: "webp" },
    { name: "PDF (.pdf)", value: "pdf" },
  ]);

  let quality = 300;
  if (
    formatChoice === "jpg" ||
    formatChoice === "jpeg" ||
    formatChoice === "webp"
  ) {
    const qualityChoice = await askSelect("Output quality?", [
      { name: "HD (150 DPI)", value: 150 },
      { name: "Full HD (300 DPI)", value: 300 },
      { name: "Ultra HD (600 DPI)", value: 600 },
      { name: "Custom", value: "custom" },
    ]);
    if (qualityChoice === "custom") {
      quality = await askNumber("Enter quality (1-600):", 300, 1, 600);
      if (!quality || quality < 1) quality = 300;
    } else {
      quality = qualityChoice;
    }
  }

  return {
    parentPath,
    folderNames,
    imageCount,
    width,
    height,
    bgColor,
    imageText,
    textColor,
    imageName,
    format: formatChoice,
    quality,
  };
}

async function generateImages(config) {
  const {
    parentPath,
    folderNames,
    imageCount,
    width,
    height,
    bgColor,
    imageText,
    textColor,
    imageName,
    format,
    quality,
  } = config;

  let totalGenerated = 0;
  console.log(chalk.cyan("\n Generating images...\n"));

  for (const folderName of folderNames) {
    const folderPath = path.join(parentPath, folderName);
    console.log(chalk.yellow(`📁 ${folderName}`));

    for (let i = 1; i <= imageCount; i++) {
      // resolve bg
      const resolvedBg = { ...bgColor };
      if (bgColor.type === "solid" && bgColor.value === "random") {
        resolvedBg.value = randomHex();
      }
      if (bgColor.type === "gradient") {
        resolvedBg.from =
          bgColor.from === "random" ? randomHex() : bgColor.from;
        resolvedBg.to = bgColor.to === "random" ? randomHex() : bgColor.to;
      }

      // resolve text color
      const solidBg =
        resolvedBg.type === "solid" ? resolvedBg.value : resolvedBg.from;
      const tc =
        textColor === "auto"
          ? contrastColor(solidBg)
          : textColor === "random"
            ? randomHex()
            : textColor;

      const label = resolveText(imageText, folderName, i);
      const fileName = resolveFileName(imageName, folderName, i, format);
      const filePath = path.join(folderPath, fileName);

      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext("2d");

      applyBackground(ctx, resolvedBg, width, height);

      const fontSize = Math.max(16, Math.min(width, height) / 10);
      ctx.fillStyle = tc;
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, width / 2, height / 2);

      const buffer =
        format === "jpg" || format === "jpeg"
          ? canvas.toBuffer("image/jpeg", { quality: quality / 600 })
          : format === "webp"
            ? canvas.toBuffer("image/png")
            : canvas.toBuffer("image/png");

      fs.writeFileSync(filePath, buffer);
      totalGenerated++;
      console.log(
        chalk.green(`  ✔ ${fileName}`) + chalk.gray(` (bg: ${solidBg})`),
      );
    }
  }

  console.log(
    chalk.bold.cyan(
      `\n✅ Done! ${totalGenerated} image${totalGenerated !== 1 ? "s" : ""} generated across ${folderNames.length} folder${folderNames.length !== 1 ? "s" : ""}.`,
    ),
  );
  console.log(chalk.gray(`📂 Output: ${parentPath}\n`));
}

const config = await collectAllInputs();
await generateImages(config);
