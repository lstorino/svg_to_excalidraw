const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { execSync } = require('child_process');
const { JSDOM } = require('jsdom');
const DOMMatrix = require('dommatrix');

// 1. Create a fake browser environment
const dom = new JSDOM();
global.window = dom.window;
global.document = dom.window.document;
global.self = dom.window;
global.DOMParser = dom.window.DOMParser;
global.DOMMatrix = DOMMatrix;
global.NodeFilter = dom.window.NodeFilter;

// 2. Import Excalidraw library safely
const svgToEx = require('svg-to-excalidraw');
const convertFunction = svgToEx.convert || (svgToEx.default && svgToEx.default.convert);

if (!convertFunction) {
    console.error("Critical Error: Could not locate the convert function.");
    process.exit(1);
}

// 3. Ensure directories exist
const inputDir = path.join(__dirname, 'input');
const outputDir = path.join(__dirname, 'output');
if (!fs.existsSync(inputDir)) fs.mkdirSync(inputDir);
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);

// 4. Setup terminal prompt
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// Helper function to process the file
function processFile(filePath, fileName) {
    try {
        const svgContent = fs.readFileSync(filePath, 'utf8');
        const { hasErrors, errors, content } = convertFunction(svgContent);

        if (hasErrors) {
            console.error(`\n❌ Errors parsing ${fileName}:`, errors);
        } else {
            const baseName = path.basename(fileName, '.svg');
            const outputPath = path.join(outputDir, `${baseName}.excalidraw`);

            const stringifiedContent = JSON.stringify(content, null, 2);
            fs.writeFileSync(outputPath, stringifiedContent);
            console.log(`✅ Success! Converted and saved to -> /output/${baseName}.excalidraw\n`);
        }
    } catch (error) {
        console.error(`\n❌ Failed to process ${fileName}: ${error.message}\n`);
    } finally {
        rl.close();
    }
}

// 5. Run the logic
rl.question('Enter the name for your SVG file (e.g., diagram.svg): ', (answer) => {
    let fileName = answer.trim();
    
    // Quality of life: add .svg if you forgot to type it
    if (!fileName.toLowerCase().endsWith('.svg')) {
        fileName += '.svg';
    }

    const expectedInputPath = path.join(inputDir, fileName);

    if (fs.existsSync(expectedInputPath)) {
        console.log(`\n🔍 Found '${fileName}' in /input. Processing...`);
        processFile(expectedInputPath, fileName);
    } else {
        console.log(`\n📂 '${fileName}' not found in /input. Opening Mac file picker...`);
        
        try {
            // Summon a native Mac file dialog specifically filtering for SVG files
            const macDialogCommand = `osascript -e 'POSIX path of (choose file of type {"public.svg-image"} with prompt "Select the SVG file you want to use")'`;
            
            const chosenFilePath = execSync(macDialogCommand).toString().trim();

            if (chosenFilePath) {
                console.log(`\n📥 Fetched file from: ${chosenFilePath}`);
                console.log(`📋 Copying into /input/${fileName}...`);
                
                // Copy the fetched file into the input folder using the name you provided
                fs.copyFileSync(chosenFilePath, expectedInputPath);
                
                // Process it
                processFile(expectedInputPath, fileName);
            }
        } catch (err) {
            // This catches if you press "Cancel" in the Mac popup
            console.log(`\n⚠️ File selection cancelled or failed. Exiting.\n`);
            rl.close();
        }
    }
});