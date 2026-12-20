$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$assetDir = Join-Path $PSScriptRoot "..\xbox\RogersvilleXbox\Assets"
New-Item -ItemType Directory -Force -Path $assetDir | Out-Null

function New-RogersvilleLogo {
    param(
        [Parameter(Mandatory = $true)][string]$FileName,
        [Parameter(Mandatory = $true)][int]$Width,
        [Parameter(Mandatory = $true)][int]$Height,
        [switch]$Wide
    )

    $bitmap = [System.Drawing.Bitmap]::new($Width, $Height)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $graphics.Clear([System.Drawing.Color]::FromArgb(255, 24, 38, 47))

    try {
        $road = [System.Drawing.Drawing2D.GraphicsPath]::new()
        $road.AddBezier(
            [System.Drawing.PointF]::new($Width * 0.08, $Height * 0.88),
            [System.Drawing.PointF]::new($Width * 0.42, $Height * 0.78),
            [System.Drawing.PointF]::new($Width * 0.20, $Height * 0.34),
            [System.Drawing.PointF]::new($Width * 0.60, $Height * 0.08)
        )
        $roadPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 76, 87, 91), [single]($Height * 0.31))
        $roadPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
        $roadPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
        $graphics.DrawPath($roadPen, $road)
        $centerPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 230, 190, 104), [single]([Math]::Max(1.2, $Height * 0.018)))
        $centerPen.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
        $graphics.DrawPath($centerPen, $road)

        $graphics.TranslateTransform([single]($Width * 0.38), [single]($Height * 0.55))
        $graphics.RotateTransform(-24)
        $deckWidth = [single]($Height * 0.50)
        $deckHeight = [single]([Math]::Max(3, $Height * 0.075))
        $deckBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 222, 91, 62))
        $wheelBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 12, 18, 22))
        $graphics.FillRectangle($deckBrush, [single](-$deckWidth / 2 + $deckHeight / 2), [single](-$deckHeight / 2), [single]($deckWidth - $deckHeight), $deckHeight)
        $graphics.FillEllipse($deckBrush, [single](-$deckWidth / 2), [single](-$deckHeight / 2), $deckHeight, $deckHeight)
        $graphics.FillEllipse($deckBrush, [single]($deckWidth / 2 - $deckHeight), [single](-$deckHeight / 2), $deckHeight, $deckHeight)
        $wheelSize = [single]([Math]::Max(2, $Height * 0.055))
        $graphics.FillEllipse($wheelBrush, [single](-$deckWidth * 0.30), [single]($deckHeight * 0.28), $wheelSize, $wheelSize)
        $graphics.FillEllipse($wheelBrush, [single]($deckWidth * 0.22), [single]($deckHeight * 0.28), $wheelSize, $wheelSize)
        $graphics.ResetTransform()

        if ($Wide) {
            $fontSize = [single]([Math]::Max(18, $Height * 0.14))
            $titleFont = [System.Drawing.Font]::new("Arial", $fontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
            $subFont = [System.Drawing.Font]::new("Arial", [single]($fontSize * 0.55), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
            $white = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 244, 240, 226))
            $gold = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 230, 190, 104))
            $graphics.DrawString("ROGERSVILLE", $titleFont, $white, [single]($Width * 0.57), [single]($Height * 0.28))
            $graphics.DrawString("SKATE GAME", $subFont, $gold, [single]($Width * 0.58), [single]($Height * 0.58))
            $titleFont.Dispose()
            $subFont.Dispose()
            $white.Dispose()
            $gold.Dispose()
        }

        $outputPath = Join-Path $assetDir $FileName
        $bitmap.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    }
    finally {
        $graphics.Dispose()
        $bitmap.Dispose()
        if ($road) { $road.Dispose() }
        if ($roadPen) { $roadPen.Dispose() }
        if ($centerPen) { $centerPen.Dispose() }
        if ($deckBrush) { $deckBrush.Dispose() }
        if ($wheelBrush) { $wheelBrush.Dispose() }
    }
}

New-RogersvilleLogo -FileName "StoreLogo.png" -Width 50 -Height 50
New-RogersvilleLogo -FileName "Square44x44Logo.png" -Width 44 -Height 44
New-RogersvilleLogo -FileName "Square150x150Logo.png" -Width 150 -Height 150
New-RogersvilleLogo -FileName "Wide310x150Logo.png" -Width 310 -Height 150 -Wide
New-RogersvilleLogo -FileName "SplashScreen.png" -Width 620 -Height 300 -Wide

Write-Host "Generated correctly sized Xbox package logos in $assetDir"
