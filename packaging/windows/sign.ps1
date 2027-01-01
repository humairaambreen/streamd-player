# Signs files with a certificate made on the spot, like an ad hoc signature on a Mac: it shows whether a file was
# changed after it was built. It does not vouch for who built it, so Windows still warns the first time.
param([Parameter(Mandatory)][string[]]$Files)
$ErrorActionPreference = "Stop"
$cert = Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert | Where-Object Subject -eq "CN=streamd" | Select-Object -First 1
if (-not $cert) {
    $cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject "CN=streamd" -KeyExportPolicy NonExportable `
        -CertStoreLocation Cert:\CurrentUser\My -NotAfter (Get-Date).AddYears(10)
}
foreach ($f in $Files) {
    Set-AuthenticodeSignature $f $cert -HashAlgorithm SHA256 -TimestampServer http://timestamp.digicert.com | Out-Null
    $s = Get-AuthenticodeSignature $f
    if ($s.SignerCertificate.Thumbprint -ne $cert.Thumbprint) { throw "$f was not signed: $($s.StatusMessage)" }
    Write-Output "signed $f"
}
