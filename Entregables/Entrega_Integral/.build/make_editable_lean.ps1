$ErrorActionPreference = 'Stop'

function Rgb([int]$r,[int]$g,[int]$b) { return $r + ($g * 256) + ($b * 65536) }

$sourceLean = 'C:\Users\Marielsys Martino\Downloads\SplitSubs - Lean Canvas comercial.pptx'
$baseDeck = 'C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\SplitSubs\Entregables\Entrega_Integral\.internal\SplitSubs_Entrega_Integral_validada_v6.pptx'
$correctedLean = 'C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\.codex-tmp\splitsubs-entrega-integral\lean-canvas-corregido-editable-v2.pptx'
$finalDeck = 'C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\SplitSubs\Entregables\Entrega_Integral\SplitSubs - Customer Development EDITABLE v2.pptx'

$blue = Rgb 47 105 190
$teal = Rgb 0 150 125
$gold = Rgb 204 139 0
$navy = Rgb 11 63 103
$white = Rgb 255 255 255

$app = New-Object -ComObject PowerPoint.Application
try {
    $lean = $app.Presentations.Open($sourceLean, $false, $false, $false)
    $slide = $lean.Slides.Item(1)

    $slide.Shapes.Item('Google Shape;116;p1').TextFrame.TextRange.Text = "Recomendaciones.`rTikTok e Instagram.`rGrupos universitarios.`rEnlace web y tiendas."
    $slide.Shapes.Item('Google Shape;123;p1').TextFrame.TextRange.Text = 'Early adopters'

    $slide.Shapes.Item('Google Shape;121;p1').Top = 350
    $slide.Shapes.Item('Google Shape;122;p1').Top = 374
    $slide.Shapes.Item('Google Shape;122;p1').Height = 44
    $slide.Shapes.Item('Google Shape;122;p1').TextFrame.TextRange.Font.Size = 10
    $slide.Shapes.Item('Google Shape;123;p1').Top = 423
    $slide.Shapes.Item('Google Shape;123;p1').Height = 24
    $slide.Shapes.Item('Google Shape;124;p1').Top = 447
    $slide.Shapes.Item('Google Shape;124;p1').Height = 32
    $slide.Shapes.Item('Google Shape;124;p1').TextFrame.TextRange.Font.Size = 9.5

    $marketTitle = $slide.Shapes.AddTextbox(1,1138,482,196,22)
    $marketTitle.TextFrame.TextRange.Text = 'Tamaño de mercado'
    $marketTitle.TextFrame.TextRange.Font.Name = 'Arial'
    $marketTitle.TextFrame.TextRange.Font.Size = 12
    $marketTitle.TextFrame.TextRange.Font.Bold = -1
    $marketTitle.TextFrame.TextRange.Font.Color.RGB = $teal
    $marketTitle.Fill.Visible = 0; $marketTitle.Line.Visible = 0

    $marketBody = $slide.Shapes.AddTextbox(1,1138,506,196,28)
    $marketBody.TextFrame.TextRange.Text = "Perú: 7,87 M jóvenes`rTrujillo: ≈285 mil jóvenes"
    $marketBody.TextFrame.TextRange.Font.Name = 'Arial'
    $marketBody.TextFrame.TextRange.Font.Size = 8.5
    $marketBody.TextFrame.TextRange.Font.Color.RGB = $navy
    $marketBody.Fill.Visible = 0; $marketBody.Line.Visible = 0

    $legend = @(
        @{x=770; label='Deseabilidad'; color=$blue},
        @{x=900; label='Factibilidad'; color=$teal},
        @{x=1015; label='Viabilidad'; color=$gold}
    )
    foreach($item in $legend){
        $dot=$slide.Shapes.AddShape(9,$item.x,104,11,11); $dot.Fill.ForeColor.RGB=$item.color; $dot.Line.Visible=0
        $lab=$slide.Shapes.AddTextbox(1,$item.x+16,101,82,18); $lab.TextFrame.TextRange.Text=$item.label; $lab.TextFrame.TextRange.Font.Name='Arial'; $lab.TextFrame.TextRange.Font.Size=8; $lab.TextFrame.TextRange.Font.Color.RGB=$navy; $lab.Fill.Visible=0; $lab.Line.Visible=0
    }

    $bars = @(
        @{x=110.3;y=172;w=239.1;c=$blue}, @{x=358.2;y=172;w=223.7;c=$teal},
        @{x=358.2;y=377.7;w=223.7;c=$gold}, @{x=590.7;y=172;w=283.4;c=$blue},
        @{x=882.8;y=172;w=223.7;c=$teal}, @{x=882.8;y=377.7;w=223.7;c=$blue},
        @{x=1115.2;y=172;w=240.2;c=$blue}, @{x=110.3;y=556.7;w=602.2;c=$gold},
        @{x=730.5;y=556.7;w=624.9;c=$gold}
    )
    foreach($b in $bars){$bar=$slide.Shapes.AddShape(1,$b.x,$b.y,$b.w,5);$bar.Fill.ForeColor.RGB=$b.c;$bar.Line.Visible=0}

    $badges = @(
        @{x=548;y=184;t='F';c=$teal}, @{x=1072;y=184;t='F';c=$teal},
        @{x=548;y=389;t='V';c=$gold}, @{x=680;y=568;t='V';c=$gold}, @{x=1322;y=568;t='V';c=$gold}
    )
    foreach($b in $badges){$circle=$slide.Shapes.AddShape(9,$b.x,$b.y,22,22);$circle.Fill.ForeColor.RGB=$b.c;$circle.Line.Visible=0;$circle.TextFrame.TextRange.Text=$b.t;$circle.TextFrame.TextRange.Font.Name='Arial';$circle.TextFrame.TextRange.Font.Size=9;$circle.TextFrame.TextRange.Font.Bold=-1;$circle.TextFrame.TextRange.Font.Color.RGB=$white;$circle.TextFrame.TextRange.ParagraphFormat.Alignment=2;$circle.TextFrame.VerticalAnchor=3}

    $lean.SaveAs($correctedLean,24)
    $lean.Close()

    $target = $app.Presentations.Open($baseDeck, $false, $false, $false)
    $target.Slides.Item(5).Delete()
    $source = $app.Presentations.Open($correctedLean, $true, $false, $false)
    $source.Slides.Item(1).Copy()
    $null = $target.Slides.Paste(5)
    $source.Close()
    $target.SaveAs($finalDeck,24)
    $target.Close()
}
finally {
    $app.Quit()
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($app) | Out-Null
}

Get-Item -LiteralPath $finalDeck | Select-Object FullName,Length,LastWriteTime
