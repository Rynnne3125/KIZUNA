$ErrorActionPreference = 'Stop'
$frontend = Split-Path -Parent $PSScriptRoot
$assetRoot = Join-Path $frontend 'public/local-review-model'
$modelRoot = Join-Path $assetRoot 'Xenova/multilingual-e5-small'
$runtimeRoot = Join-Path $assetRoot 'runtime'
$runtimeSource = Join-Path $frontend 'node_modules/@huggingface/transformers/dist'

if (!(Test-Path -LiteralPath $runtimeSource)) {
    throw 'Run npm ci in frontend before preparing the offline review assets.'
}

New-Item -ItemType Directory -Force -Path (Join-Path $modelRoot 'onnx'), $runtimeRoot | Out-Null
foreach ($file in @('config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx')) {
    $destination = Join-Path $modelRoot $file
    if (Test-Path -LiteralPath $destination) { continue }
    $url = "https://huggingface.co/Xenova/multilingual-e5-small/resolve/main/$file"
    curl.exe --fail --location --retry 2 --output "$destination.download" $url
    if ($LASTEXITCODE -ne 0) { throw "Could not download $file." }
    Move-Item -LiteralPath "$destination.download" -Destination $destination -Force
}

foreach ($file in @('ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm')) {
    Copy-Item -LiteralPath (Join-Path $runtimeSource $file) -Destination $runtimeRoot
}
Write-Output 'Offline review assets are ready.'
