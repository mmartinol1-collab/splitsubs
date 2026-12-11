$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$source = 'C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\SplitSubs\Entregables\Entrega_Integral\SplitSubs - Customer Development FOROS CORREGIDOS.pptx'
$draft = 'C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\.codex-tmp\splitsubs-foros-clickable\SplitSubs_foros_clickable_draft.pptx'
$images = @(
    'C:\Users\MARIEL~1\AppData\Local\Temp\codex-clipboard-daffc185-033d-41b7-9ece-e0c37dc3db90.png',
    'C:\Users\MARIEL~1\AppData\Local\Temp\codex-clipboard-29f27915-17a3-4529-bb08-fd55674f9c1b.png',
    'C:\Users\MARIEL~1\AppData\Local\Temp\codex-clipboard-27f9e4c8-34f9-4cf0-b276-91aba054c2ad.png',
    'C:\Users\MARIEL~1\AppData\Local\Temp\codex-clipboard-0809904f-b2c4-420d-81e7-178011dd55ab.png'
)

$urls = @(
    'https://www.reddit.com/r/Adulting/comments/1w59eqq/couples_how_do_you_actually_keep_track_of_shared/?tl=es-419',
    'https://www.reddit.com/r/askspain/comments/1sgwgg4/c%C3%B3mo_organiz%C3%A1is_gastos_en_viajes_con_amigos/',
    'https://www.reddit.com/r/SpainFIRE/comments/1p09to7/soy_el_%C3%BAnico_o_las_apps_de_presupuestos_son_un/',
    'https://www.reddit.com/r/Fire/comments/1q2otit/shared_expense_tracking_app_for_a_household_that/?tl=es-419'
)

$content = @(
    @('FORO 1 · SEGUIMIENTO RECURRENTE', '“Lo pesado es hacer el seguimiento cuando hay gastos que sí son 50/50 mientras otros no.”', 'Queja observada', 'Cambian la cuenta de origen, el porcentaje y el momento de liquidación.', 'Aporte a SplitSubs', 'Monto y fecha individual para cada integrante.'),
    @('FORO 2 · VIAJES CON AMIGOS', '“Uno paga unas cosas, otro otras, y luego nadie sabe quién debe qué exactamente.”', 'Queja observada', 'Las notas y transferencias finales no conservan un saldo claro.', 'Aporte a SplitSubs', 'División por consumo y seguimiento de pagos pendientes.'),
    @('FORO 3 · LÍMITES DE LAS APPS', '“El límite diario de 3 movimientos es un rollo. Solo soluciona la mitad.”', 'Queja observada', 'Los límites y los ajustes manuales generan fricción en el uso continuo.', 'Aporte a SplitSubs', 'Plan gratuito definido y Premium con registros ilimitados.'),
    @('FORO 4 · VISTA COMPARTIDA SIMPLE', '“La mayoría de las apps son demasiado complicadas o se enfocan en dividir las cuentas.”', 'Queja observada', 'Las familias quieren consultar gastos sin aprender una herramienta compleja.', 'Aporte a SplitSubs', 'Grupos compartidos con una interfaz simple y visible para todos.')
)

function Set-Text($shape, $text, $size, $color, $bold = $false, $italic = $false) {
    $shape.TextFrame.TextRange.Text = $text
    $shape.TextFrame.TextRange.Font.Name = 'Aptos'
    $shape.TextFrame.TextRange.Font.Size = [double]$size
    $shape.TextFrame.TextRange.Font.Color.RGB = $color
    $shape.TextFrame.TextRange.Font.Bold = $(if ($bold) { -1 } else { 0 })
    $shape.TextFrame.TextRange.Font.Italic = $(if ($italic) { -1 } else { 0 })
    $shape.TextFrame.MarginLeft = 8
    $shape.TextFrame.MarginRight = 8
    $shape.TextFrame.MarginTop = 5
    $shape.TextFrame.MarginBottom = 3
    $shape.TextFrame.TextRange.ParagraphFormat.SpaceAfter = 0
}

function Add-TextBox($slide, $left, $top, $width, $height, $text, $size, $color, $bold = $false, $italic = $false) {
    $shape = $slide.Shapes.AddTextbox(1, $left, $top, $width, $height)
    Set-Text $shape $text $size $color $bold $italic
    return $shape
}

New-Item -ItemType Directory -Path (Split-Path $draft) -Force | Out-Null
$pp = New-Object -ComObject PowerPoint.Application
$pp.Visible = -1

try {
    $pres = $pp.Presentations.Open($source, $false, $false, $false)

    foreach ($idx in @(16, 17)) {
        $s = $pres.Slides.Item($idx)
        for ($i = $s.Shapes.Count; $i -ge 8; $i--) { $s.Shapes.Item($i).Delete() }
    }
    $pres.Slides.Item(17).Duplicate() | Out-Null
    $pres.Slides.Item(18).Duplicate() | Out-Null

    for ($n = 0; $n -lt 4; $n++) {
        $s = $pres.Slides.Item(16 + $n)
        if ($s.Shapes.Count -gt 7) {
            for ($i = $s.Shapes.Count; $i -ge 8; $i--) { $s.Shapes.Item($i).Delete() }
        }
        $s.Shapes.Item(1).TextFrame.TextRange.Text = 'Evidencia visual de los foros'
        $s.Shapes.Item(2).TextFrame.TextRange.Text = 'La captura muestra la queja completa. Haz clic sobre ella para abrir el hilo original.'
        $s.Shapes.Item(6).TextFrame.TextRange.Text = 'Fuente: Reddit · captura y enlace al hilo original'

        $im = [System.Drawing.Image]::FromFile($images[$n])
        try {
            $maxW = 515.0
            $maxH = 365.0
            $scale = [Math]::Min($maxW / $im.Width, $maxH / $im.Height)
            $w = $im.Width * $scale
            $h = $im.Height * $scale
        } finally { $im.Dispose() }
        $x = 48 + (($maxW - $w) / 2)
        $y = 112 + (($maxH - $h) / 2)
        $pic = $s.Shapes.AddPicture($images[$n], 0, -1, $x, $y, $w, $h)
        $pic.Line.ForeColor.RGB = 14540253
        $pic.Line.Weight = 1
        $pic.ActionSettings.Item(1).Action = 7
        $pic.ActionSettings.Item(1).Hyperlink.Address = $urls[$n]

        $panel = $s.Shapes.AddShape(5, 588, 112, 324, 365)
        $panel.Fill.ForeColor.RGB = 16777215
        $panel.Fill.Solid()
        $panel.Line.ForeColor.RGB = 14540253
        $panel.Line.Weight = 1

        Add-TextBox $s 606 128 288 28 $content[$n][0] 11.5 3395071 $true | Out-Null
        Add-TextBox $s 606 168 288 78 $content[$n][1] 14 2500134 $false $true | Out-Null
        Add-TextBox $s 606 260 288 18 $content[$n][2] 10.5 12686638 $true | Out-Null
        Add-TextBox $s 606 282 288 55 $content[$n][3] 11 2500134 | Out-Null
        Add-TextBox $s 606 350 288 18 $content[$n][4] 10.5 6386555 $true | Out-Null
        Add-TextBox $s 606 372 288 55 $content[$n][5] 11 2500134 | Out-Null
        $hint = Add-TextBox $s 606 444 288 18 '↗ Clic en la captura para abrir Reddit' 9 5128758 $false
        $hint.ActionSettings.Item(1).Action = 7
        $hint.ActionSettings.Item(1).Hyperlink.Address = $urls[$n]
    }

    foreach ($s in $pres.Slides) {
        foreach ($sh in $s.Shapes) {
            if ($sh.HasTextFrame -eq -1 -and $sh.TextFrame.HasText -eq -1 -and $sh.Top -gt 495 -and $sh.Left -gt 850) {
                $sh.TextFrame.TextRange.Text = [string]$s.SlideIndex
            }
        }
    }

    $pres.SaveAs($draft, 24)
    $pres.Close()
}
finally {
    $pp.Quit()
}

Write-Output $draft
