# Ascend on your watch, a Forerunner 570, from Windows. It is built here, on your own computer, with Garmin's own kit, because
# it carries your own address and key. Ascend copies the whole command for you, with your line in it:
#
#   powershell -ExecutionPolicy ByPass -c "irm https://raw.githubusercontent.com/hamzash10/Beast-Mode/main/watch/app/windows.ps1 | iex; Ascend 'YOUR LINE'"
#
# It says what is missing and goes on by itself when it is there, builds the app, and copies it onto the watch. It asks for no
# rights as an administrator. What it keeps is in two folders of yours: AppData\Local\Ascend, and .ascend-watch (your signature).
# It is written for the PowerShell that comes with Windows (5.1), in plain ASCII.

function Ascend {
    param([string]$Line = '')

    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'   # its bar makes downloads many times slower
    $Page = 'https://developer.garmin.com/connect-iq/sdk/'
    $Code = 'https://github.com/hamzash10/Beast-Mode/archive/refs/heads/main.zip'
    $JavaName = 'jdk-17.0.17+10-jre'
    $JavaFrom = 'https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.17%2B10/OpenJDK17U-jre_x64_windows_hotspot_17.0.17_10.zip'
    $JavaSum = 'bd17db1cc08b3a8a98cedc7b8b8a203f683793be65a9ffbe4ceaacde71fc2b6b'
    $Sizes = [ordered]@{ fr57047mm = '47 mm'; fr57042mm = '42 mm' }

    function Join([string]$a, [string[]]$more) { foreach ($m in $more) { $a = [IO.Path]::Combine($a, $m) }; $a }
    function Step([string]$n, [string]$t) { Write-Host ''; Write-Host "  [$n] $t" -ForegroundColor Cyan }
    function Say([string]$t) { Write-Host "      $t" }
    function Good([string]$t) { Write-Host "      $t" -ForegroundColor Green }
    function Halt([string]$t) { throw [InvalidOperationException]$t }

    # ---- files
    function Get-File([string]$url, [string]$to) {
        for ($i = 1; ; $i++) {
            try { Invoke-WebRequest -Uri $url -OutFile $to -UseBasicParsing; return } catch {
                if ($i -ge 3) { Halt "This could not be downloaded: $url`n$($_.Exception.Message)`nCheck the internet and run the command again." }
                Start-Sleep -Seconds 3
            }
        }
    }
    function Clear-Folder([string]$p, [switch]$Soft) {
        try { if (Test-Path -LiteralPath $p) { Remove-Item -LiteralPath $p -Recurse -Force } } catch { if (-not $Soft) { throw } }
    }
    function Expand-Zip([string]$zip, [string]$to) {
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        Clear-Folder $to
        [IO.Compression.ZipFile]::ExtractToDirectory($zip, $to)
    }

    # ---- Garmin's kit: the SDK Manager keeps it here
    $Kit = Join $env:APPDATA @('Garmin', 'ConnectIQ')
    function Get-Jar {
        $c = Join $Kit @('current-sdk.cfg'); $try = @()
        if (Test-Path -LiteralPath $c) { $try += [IO.File]::ReadAllText($c).Trim().TrimEnd('\', '/') }
        $s = Join $Kit @('Sdks')
        if (Test-Path -LiteralPath $s) { $try += @(Get-ChildItem -LiteralPath $s -Directory | Sort-Object LastWriteTime -Descending | ForEach-Object { $_.FullName }) }
        foreach ($t in $try) {
            if (-not $t) { continue }
            $j = Join $t @('bin', 'monkeybrains.jar')
            if (Test-Path -LiteralPath $j) { return $j }
        }
        ''
    }
    function Get-Size { $Sizes.Keys | Where-Object { Test-Path -LiteralPath (Join $Kit @('Devices', $_, 'compiler.json')) } }
    # what of it is here, in a word that stays the same only when nothing is being written any more
    function Get-Weight {
        $n = 0; $b = 0
        $jar = Get-Jar; $dirs = @(); if ($jar) { $dirs += Split-Path -Parent $jar }
        foreach ($d in @(Get-Size)) { $dirs += Join $Kit @('Devices', $d) }
        foreach ($d in $dirs) { Get-ChildItem -LiteralPath $d -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object { $n++; $b += $_.Length } }
        "$n $b"
    }
    function Wait-Still { while ($true) { $a = Get-Weight; Start-Sleep -Seconds 2; if ($a -eq (Get-Weight)) { return } } }
    function Wait-Kit {
        $told = ''
        while ($true) {
            $jar = Get-Jar; $have = @(Get-Size)
            if ($jar -and $have.Count) { Wait-Still; return }
            $now = "$([bool]$jar) $($have.Count)"
            if (-not $told) {
                Say 'It is not complete yet. In the SDK Manager, from the page that opens now:'
                Say '1. Sign in with your Garmin account.'
                Say '2. SDK: download the newest one, and say yes when it asks whether to use it.'
                Say '3. Devices: download the Forerunner 570, in the size of your watch (47 or 42 mm).'
                Say 'Leave this window open. It goes on by itself when they are here.'
                try { Start-Process $Page } catch { Say $Page }
            }
            if ($now -ne $told) {
                if ($jar) { Good 'The SDK is here. The Forerunner 570 is still missing (Devices).' }
                elseif ($have.Count) { Good 'The Forerunner 570 is here. The SDK is still missing.' }
                $told = $now
            }
            Start-Sleep -Seconds 3
        }
    }

    # ---- Java, a copy of its own: the official one, held against its checksum
    function Get-Java([string]$home_) {
        $dir = Join $home_ @('java'); $exe = Join $dir @($JavaName, 'bin', 'java.exe'); $whole = Join $dir @("$JavaName.ok")
        if ((Test-Path -LiteralPath $exe) -and (Test-Path -LiteralPath $whole)) { return $exe }
        Say 'Downloading it once, 42 MB ...'
        $zip = Join $home_ @('java.zip')
        Get-File $JavaFrom $zip
        if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $JavaSum) { Remove-Item -LiteralPath $zip -Force; Halt 'The download of Java arrived damaged. Run the command again.' }
        Expand-Zip $zip $dir
        [IO.File]::WriteAllText($whole, $JavaSum)
        Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue
        $exe
    }

    # ---- a signature of your own, made once: the watch wants every app signed. PKCS#8, written by hand, because this PowerShell cannot
    function ConvertTo-Der([int]$tag, [byte[]]$body) {
        $n = $body.Length
        if ($n -lt 128) { $h = @($tag, $n) } elseif ($n -lt 256) { $h = @($tag, 129, $n) } else { $h = @($tag, 130, [int][Math]::Floor($n / 256), ($n % 256)) }
        $o = New-Object byte[] ($h.Count + $n)
        for ($i = 0; $i -lt $h.Count; $i++) { $o[$i] = [byte]$h[$i] }
        [Array]::Copy($body, 0, $o, $h.Count, $n)
        , $o
    }
    function ConvertTo-DerNumber([byte[]]$b) {
        $i = 0; while ($i -lt $b.Length - 1 -and $b[$i] -eq 0) { $i++ }
        $z = [int]($b[$i] -gt 127); $v = New-Object byte[] ($b.Length - $i + $z)
        [Array]::Copy($b, $i, $v, $z, $b.Length - $i)
        , (ConvertTo-Der 2 $v)
    }
    function Get-Signature {
        $dir = Join $env:USERPROFILE @('.ascend-watch'); $f = Join $dir @('key.der')
        if ((Test-Path -LiteralPath $f) -and (Get-Item -LiteralPath $f).Length -gt 1000) { return $f }
        [void][IO.Directory]::CreateDirectory($dir)
        $rsa = New-Object System.Security.Cryptography.RSACryptoServiceProvider 4096
        try { $rsa.PersistKeyInCsp = $false; $p = $rsa.ExportParameters($true) } finally { $rsa.Dispose() }
        $m = New-Object IO.MemoryStream
        foreach ($x in @([byte[]]@(0)), $p.Modulus, $p.Exponent, $p.D, $p.P, $p.Q, $p.DP, $p.DQ, $p.InverseQ) { $d = ConvertTo-DerNumber $x; $m.Write($d, 0, $d.Length) }
        $key = ConvertTo-Der 4 (ConvertTo-Der 48 $m.ToArray())
        $m = New-Object IO.MemoryStream
        # version 0, then "this is RSA"
        foreach ($d in [byte[]]@(2, 1, 0), [byte[]]@(48, 13, 6, 9, 42, 134, 72, 134, 247, 13, 1, 1, 1, 5, 0), $key) { $m.Write($d, 0, $d.Length) }
        [IO.File]::WriteAllBytes($f, (ConvertTo-Der 48 $m.ToArray()))
        $f
    }

    # ---- the watch: it shows up like a phone does, without a letter; some show up as a drive
    function Get-Inside($item, [string]$name) {
        $f = $null; try { $f = $item.GetFolder } catch { $f = $null }
        if ($f) { foreach ($i in @($f.Items())) { if ($i.Name -eq $name) { return $i } } }
    }
    function Find-Watch($shell) {
        foreach ($d in [IO.DriveInfo]::GetDrives()) {
            try { $a = Join $d.Name @('GARMIN', 'Apps'); if ($d.IsReady -and (Test-Path -LiteralPath $a)) { return @{ Name = "$($d.VolumeLabel) ($($d.Name))"; Folder = $a; Drive = $true } } } catch { continue }
        }
        if (-not $shell) { return }
        foreach ($d in @($shell.NameSpace(17).Items())) {
            if ($d.IsFileSystem -or -not ($d.Name -match 'Forerunner|Garmin' -or $d.Path -match 'vid_091e')) { continue }
            foreach ($s in @($d) + @($d.GetFolder.Items())) {
                $g = Get-Inside $s 'GARMIN'; if (-not $g) { continue }
                $a = Get-Inside $g 'Apps'; if ($a) { return @{ Name = $d.Name; Folder = $a; Drive = $false } }
            }
        }
    }
    function Copy-ToWatch([string]$prg) {
        $shell = $null; try { $shell = New-Object -ComObject Shell.Application } catch { $shell = $null }
        $w = $null; $n = 0
        while ($true) {
            try { $w = Find-Watch $shell } catch { $w = $null }
            if ($w) { break }
            $n++
            if ($n -eq 1) { Say 'Plug it in with its cable, and leave it on. It can take half a minute until it is seen.' }
            if ($n -eq 20) {
                Say 'Not seen yet. Try another USB port. If the watch shows a question, choose the one with files (MTP).'
                Say 'You can also copy it by hand: the file is in the window that opens now. On the watch it belongs in GARMIN, then Apps.'
                try { Start-Process explorer.exe "/select,`"$prg`"" } catch { Say $prg }
            }
            Start-Sleep -Seconds 3
        }
        Good "Found: $($w.Name)"
        if ($w.Drive) { Copy-Item -LiteralPath $prg -Destination $w.Folder -Force; return $true }
        $old = (Get-Inside $w.Folder 'Ascend.prg') -or (Get-Inside $w.Folder 'Ascend')
        if ($old) { Say 'One from before is still on it. If Windows asks whether to replace it, say yes.' }
        $w.Folder.GetFolder.CopyHere([string]$prg, 16)
        if ($old) { Start-Sleep -Seconds 15 }
        for ($i = 0; $i -lt 60; $i++) {
            Start-Sleep -Seconds 1
            if ((Get-Inside $w.Folder 'Ascend.prg') -or (Get-Inside $w.Folder 'Ascend')) { Start-Sleep -Seconds 3; return $true }
        }
        $false
    }

    try {
        Write-Host ''; Write-Host '  Ascend on your watch' -ForegroundColor White
        $Line = $Line.Trim()
        if ($Line -cnotmatch '^https://script\.google\.com/[A-Za-z0-9_./-]+/exec\|[0-9a-f]{40}$') { Halt 'Your line is missing in the command. Copy the command again in Ascend, and paste all of it.' }
        $Url, $Key = $Line.Split('|')
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072
        $Home_ = Join $env:LOCALAPPDATA @('Ascend'); [void][IO.Directory]::CreateDirectory($Home_)

        Step '1/4' "Garmin's kit"
        Wait-Kit
        $dev = @(Get-Size)[0]
        # only one watch in the kit: that is his. More of them (all are being downloaded, or both sizes): he has to say it
        if (@(Get-ChildItem -LiteralPath (Join $Kit @('Devices')) -Directory).Count -gt 1) {
            $dev = ''
            while (-not $dev) { Write-Host '      Which size is your watch, 47 or 42? ' -NoNewline; $x = Read-Host; if ($x -match '47') { $dev = 'fr57047mm' } elseif ($x -match '42') { $dev = 'fr57042mm' } }
            $f = Join $Kit @('Devices', $dev, 'compiler.json')
            if (-not (Test-Path -LiteralPath $f)) {
                Say 'That one is not here yet. It goes on by itself when it is (SDK Manager, Devices, Forerunner 570).'
                while (-not (Test-Path -LiteralPath $f)) { Start-Sleep -Seconds 3 }
            }
            Wait-Still
        }
        $jar = Get-Jar
        Good "Here, with the Forerunner 570 in $($Sizes[$dev])"

        Step '2/4' 'Java'
        $java = Get-Java $Home_
        Good 'Here'

        Step '3/4' 'Building the app'
        $zip = Join $Home_ @('code.zip'); $src = Join $Home_ @('code'); $prg = Join $Home_ @('Ascend.prg')
        try {
            Get-File $Code $zip; Expand-Zip $zip $src; Remove-Item -LiteralPath $zip -Force
            $app = Join (Get-ChildItem -LiteralPath $src -Directory | Select-Object -First 1).FullName @('watch', 'app')
            $pair = "(:background, :glance)`nmodule Pair {`n    const URL = `"$Url`";`n    const KEY = `"$Key`";`n}`n"
            [IO.File]::WriteAllText((Join $app @('source', 'Pair.mc')), $pair, (New-Object Text.UTF8Encoding $false))
            if (Test-Path -LiteralPath $prg) { Remove-Item -LiteralPath $prg -Force }
            $with = @('-Xms256m', '-Dfile.encoding=UTF-8', '-Duser.language=en', '-Duser.country=US', '-jar', $jar, '-f', (Join $app @('monkey.jungle')), '-o', $prg, '-y', (Get-Signature), '-d', $dev, '-l', '0', '-r', '-w')
            & $java $with | Out-Host
            $ok = $LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath $prg)
        } finally { Clear-Folder $src -Soft }   # your key was in it
        if (-not $ok) { Halt 'It did not build. Send a picture of the lines above.' }
        Good 'Built'

        Step '4/4' 'Your watch'
        if (Copy-ToWatch $prg) { Good 'Copied' } else {
            Say "Windows did not say that it arrived. Look on the watch in GARMIN, Apps. If Ascend.prg is not there, copy it by hand from:"
            Say $prg
        }
        Write-Host ''
        Write-Host '  Now unplug the watch, and open Ascend on it once.' -ForegroundColor Green
        Write-Host '  From then on it sends by itself. Ascend tells you when its first message is in.'
        Write-Host ''
    } catch {
        Write-Host ''
        foreach ($l in "$($_.Exception.Message)".Split("`n")) { Write-Host "  $l" -ForegroundColor Yellow }
        if ($_.Exception -isnot [InvalidOperationException]) { Write-Host "  (line $($_.InvocationInfo.ScriptLineNumber)) Send a picture of this." -ForegroundColor Yellow }
        Write-Host ''
    }
}
