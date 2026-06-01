# imgseeder

An offline image generation tool for development and testing.

## Warning

> **Based on real experience:**
>
> - Generating **10,000+ folders** with **10,000+ images** will freeze your system
> - Each image is processed in memory before writing to disk
> - Your CPU and RAM will max out on large generations
> - Force shutdown may be the only option if system freezes
> - Start small - text with **10 folders / 100 images** first
> - Scale up gradually based on your hardware capability


## Installation

### Windows
npm install -g imgseeder

### Mac / Linux
sudo npm install -g imgseeder

### Or fix permissions permanentely
mkdir ~/.npm-global
npm config set prefix '~/.npm-global'
echo 'export PATH=~/.npm-global/bin:$PATH' >> ~/.bashrc
source ~/.bashrc
npm install -g imgseeder

## Usage
imgseeder

## It Works

- Generates placeholder images in bulk
- Works offline
- Customizable folder structure and naming
- Configurable image dimensions
- Solid colors or gradient backgrounds
- Text overlay on images
- Multiple format support (PNG, JPEG, WebP)
- Interactive CLI prompts for easy setup
- Cross platform (Mac, Windows, Linux)

## Author

sg-dev