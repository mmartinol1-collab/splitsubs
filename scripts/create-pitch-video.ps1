$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$out = Join-Path $project 'Entregables\Video Pitch SplitSubs'
$frames = Join-Path $out 'frames'
$segments = Join-Path $out 'segments'
$voice = Join-Path $out 'narracion.wav'
$silent = Join-Path $out 'video-sin-audio.mp4'
$final = Join-Path $out 'SplitSubs - Video Pitch.mp4'
$ffmpeg = Join-Path $project '.video-tools\node_modules\ffmpeg-static\ffmpeg.exe'

New-Item -ItemType Directory -Force -Path $out, $segments | Out-Null
python (Join-Path $PSScriptRoot 'render-pitch-frames.py')

$script = @'
SplitSubs nace de un problema cotidiano: en una salida o suscripción compartida, una persona paga primero y después debe recordar quién consumió, cuánto debe y cuándo pagará. La información termina dispersa entre chats, calculadoras y transferencias.

Nuestra solución reúne suscripciones y salidas en una sola aplicación. El usuario puede fotografiar una boleta, revisar los consumos detectados, repartir por igual o por plato y controlar los pagos de cada integrante.

Empezamos en Trujillo, con estudiantes y jóvenes trabajadores. Nuestro mercado disponible estimado es de doscientos ochenta y cinco mil jóvenes, y el mercado inicial considera cuatrocientos setenta estudiantes de la UPAO. Nuestro early adopter es el estudiante de dieciocho a veinticinco años de la UPAO Trujillo que organiza salidas, adelanta el pago y cobra a los demás.

SplitSubs funciona con un modelo freemium. El plan Premium cuesta cinco soles con noventa al mes e incluye suscripciones y escaneos ilimitados.

Con SplitSubs, compartir gastos deja de ser perseguir pagos. Cada persona conoce su monto y su fecha.
'@

Add-Type -AssemblyName System.Speech
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$speaker.SelectVoice('Microsoft Helena Desktop')
$speaker.Rate = 0
$speaker.Volume = 100
$speaker.SetOutputToWaveFile($voice)
$speaker.Speak($script)
$speaker.Dispose()

$probe = & $ffmpeg -i $voice 2>&1 | Select-String 'Duration:' | Select-Object -First 1
if (-not $probe) { throw 'No se pudo medir la narración.' }
$match = [regex]::Match($probe.Line, 'Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)')
$duration = [int]$match.Groups[1].Value * 3600 + [int]$match.Groups[2].Value * 60 + [double]$match.Groups[3].Value
$sceneDuration = [math]::Ceiling(($duration + 1.5) / 7 * 100) / 100

$segmentFiles = @()
for ($i = 1; $i -le 7; $i++) {
  $frame = Join-Path $frames ('scene-{0:d2}.png' -f $i)
  $segment = Join-Path $segments ('segment-{0:d2}.mp4' -f $i)
  $fadeOut = [math]::Max(0.1, $sceneDuration - 0.6).ToString('0.00', [cultureinfo]::InvariantCulture)
  $seconds = $sceneDuration.ToString('0.00', [cultureinfo]::InvariantCulture)
  & $ffmpeg -loglevel error -y -loop 1 -i $frame -t $seconds -vf "scale=1920:1080,fade=t=in:st=0:d=0.45,fade=t=out:st=${fadeOut}:d=0.55" -r 30 -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p $segment | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "No se pudo renderizar la escena $i." }
  $segmentFiles += $segment
}

$concat = Join-Path $segments 'concat.txt'
$segmentFiles | ForEach-Object { "file '$($_.Replace("'", "''"))'" } | Set-Content -Encoding utf8 $concat
& $ffmpeg -loglevel error -y -f concat -safe 0 -i $concat -c copy $silent | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'No se pudieron unir las escenas.' }
& $ffmpeg -loglevel error -y -i $silent -i $voice -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart $final | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'No se pudo añadir la narración.' }

Write-Output $final
