$ErrorActionPreference = 'Stop'

$source = 'C:\Users\Marielsys Martino\Downloads\SplitSubs - Customer Development EDITABLE FINAL.pptx'
$draft = 'C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\.codex-tmp\splitsubs-foros-edit\SplitSubs_foros_corregidos_draft.pptx'
$captures = 'C:\Users\Marielsys Martino\OneDrive\Desktop\CODEX\SplitSubs\Entregables\Entrega_Integral\Capturas foros'

$pp = New-Object -ComObject PowerPoint.Application
$pp.Visible = -1

function Set-Text($shape, $text, $size, $color, $bold = $false, $italic = $false) {
    $shape.TextFrame.TextRange.Text = $text
    $shape.TextFrame.TextRange.Font.Name = 'Aptos'
    $shape.TextFrame.TextRange.Font.Size = [double]$size
    $shape.TextFrame.TextRange.Font.Color.RGB = $color
    $shape.TextFrame.TextRange.Font.Bold = $(if ($bold) { -1 } else { 0 })
    $shape.TextFrame.TextRange.Font.Italic = $(if ($italic) { -1 } else { 0 })
    $shape.TextFrame.TextRange.ParagraphFormat.SpaceAfter = 0
    $shape.TextFrame.MarginLeft = 7
    $shape.TextFrame.MarginRight = 7
    $shape.TextFrame.MarginTop = 4
    $shape.TextFrame.MarginBottom = 3
}

function Add-TextBox($slide, $left, $top, $width, $height, $text, $size, $color, $bold = $false) {
    $shape = $slide.Shapes.AddTextbox(1, $left, $top, $width, $height)
    Set-Text $shape $text $size $color $bold $false
    return $shape
}

function Style-TableCell($cellShape, $text, $size, $bold, $italic, $fillColor) {
    $cellShape.Fill.ForeColor.RGB = $fillColor
    $cellShape.Fill.Solid()
    Set-Text $cellShape $text $size 2500134 $bold $italic
    $cellShape.TextFrame.VerticalAnchor = 1
}

try {
    $pres = $pp.Presentations.Open($source, $false, $false, $false)
    $slide = $pres.Slides.Item(15)

    $slide.Shapes.Item(1).TextFrame.TextRange.Text = 'Análisis de foros de discusión'
    $slide.Shapes.Item(2).TextFrame.TextRange.Text = 'Cuatro conversaciones públicas aportan verbatims sobre salidas y gastos recurrentes.'

    for ($i = $slide.Shapes.Count; $i -ge 8; $i--) { $slide.Shapes.Item($i).Delete() }

    $tableShape = $slide.Shapes.AddTable(5, 5, 48, 103, 864, 315)
    $table = $tableShape.Table
    $widths = @(102, 133, 257, 166, 206)
    for ($c = 1; $c -le 5; $c++) { $table.Columns.Item($c).Width = $widths[$c - 1] }
    $table.Rows.Item(1).Height = 38
    for ($r = 2; $r -le 5; $r++) { $table.Rows.Item($r).Height = 69.25 }

    $headers = @('FUENTE', 'CONTEXTO', 'VERBATIM', 'PATRÓN', 'RELACIÓN CON SPLITSUBS')
    $rows = @(
        @('Reddit · r/Adulting', 'Pareja; gastos recurrentes', '“Lo pesado es hacer el seguimiento cuando hay gastos que sí son 50/50 mientras otros no.”', 'Cambian porcentajes, responsables y fechas.', 'Monto y fecha individual en gastos recurrentes.'),
        @('Reddit · r/askspain', 'Viaje con amigos', '“Uno paga unas cosas, otro otras, y luego nadie sabe quién debe qué exactamente.”', 'Notas y transferencias no mantienen un saldo claro.', 'División de salidas y seguimiento de pendientes.'),
        @('Reddit · r/SpainFIRE', 'Pareja; cuentas separadas', '“El límite diario de 3 movimientos es un rollo. Solo soluciona la mitad.”', 'Los límites y el trabajo manual reducen la utilidad.', 'Plan gratuito limitado y Premium ilimitado.'),
        @('Reddit · r/Fire', 'Familia; panel compartido', '“La mayoría de las apps son demasiado complicadas o se enfocan en dividir las cuentas.”', 'Se busca una vista compartida fácil de entender.', 'Grupos y registro compartido con interfaz simple.')
    )

    for ($c = 1; $c -le 5; $c++) {
        Style-TableCell $table.Cell(1, $c).Shape $headers[$c - 1] 10.5 $true $false 15921906
    }
    for ($r = 2; $r -le 5; $r++) {
        for ($c = 1; $c -le 5; $c++) {
            Style-TableCell $table.Cell($r, $c).Shape $rows[$r - 2][$c - 1] 9.2 $false ($c -eq 3) 16777215
        }
    }

    $note = $slide.Shapes.AddShape(5, 48, 433, 864, 46)
    $note.Fill.ForeColor.RGB = 16382457
    $note.Fill.Solid()
    $note.Line.ForeColor.RGB = 14540253
    Set-Text $note 'Lectura: el problema no termina al dividir. Continúa al registrar pagos distintos y recordar quién sigue debiendo. Evidencia exploratoria internacional; no sustituye la validación en Trujillo.' 11 2500134 $false $false
    $slide.Shapes.Item(6).TextFrame.TextRange.Text = 'Reddit · publicaciones consultadas el 22/10/2026'

    $dup1 = $slide.Duplicate().Item(1)
    $dup2 = $dup1.Duplicate().Item(1)

    $evidenceSlides = @($dup1, $dup2)
    foreach ($s in $evidenceSlides) {
        for ($i = $s.Shapes.Count; $i -ge 8; $i--) { $s.Shapes.Item($i).Delete() }
        $s.Shapes.Item(1).TextFrame.TextRange.Text = 'Evidencia visual de los foros'
        $s.Shapes.Item(2).TextFrame.TextRange.Text = 'Las capturas conservan el título, el contexto y el texto original de cada publicación.'
        $s.Shapes.Item(6).TextFrame.TextRange.Text = 'Fuente: Reddit · capturas obtenidas el 22/10/2026'
    }

    $evidence = @(
        @($dup1, 'FORO 1 · SEGUIMIENTO RECURRENTE', 'Foro 1 - Seguimiento de gastos compartidos.png', 'Cambian las cuentas de origen, el reparto y el momento de liquidación.', 'reddit.com/r/Adulting/comments/1w59eqq/'),
        @($dup1, 'FORO 2 · VIAJES CON AMIGOS', 'Foro 2 - Gastos en viajes con amigos.png', 'Después de varios pagos, el grupo pierde claridad sobre quién debe qué.', 'reddit.com/r/askspain/comments/1sgwgg4/'),
        @($dup2, 'FORO 3 · LÍMITES DE LAS APPS', 'Foro 3 - Limitaciones de apps y presupuesto.png', 'Los límites y ajustes manuales generan fricción en el uso continuo.', 'reddit.com/r/SpainFIRE/comments/1p09to7/'),
        @($dup2, 'FORO 4 · VISTA COMPARTIDA SIMPLE', 'Foro 4 - Panel compartido simple.png', 'Las familias buscan una interfaz compartida que no sea complicada.', 'reddit.com/r/Fire/comments/1q2otit/')
    )

    for ($i = 0; $i -lt $evidence.Count; $i++) {
        $item = $evidence[$i]
        $s = $item[0]
        $slot = $i % 2
        $x = $(if ($slot -eq 0) { 48 } else { 489 })
        $accent = $(if ($slot -eq 0) { 3395071 } else { 12686638 })
        $label = Add-TextBox $s $x 102 400 18 $item[1] 10.5 $accent $true
        $imgPath = Join-Path $captures $item[2]
        $pic = $s.Shapes.AddPicture($imgPath, 0, -1, $x, 126, 400, 228)
        $pic.Line.ForeColor.RGB = 14540253
        $pic.Line.Weight = 0.8
        $box = $s.Shapes.AddShape(5, $x, 366, 400, 86)
        $box.Fill.ForeColor.RGB = 16777215
        $box.Fill.Solid()
        $box.Line.ForeColor.RGB = 14540253
        Set-Text $box ($item[3] + "`r`n" + $item[4]) 10.5 2500134 $false $false
        $box.TextFrame.TextRange.Paragraphs(2).Font.Size = 8.5
        $box.TextFrame.TextRange.Paragraphs(2).Font.Color.RGB = 5128758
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
