# Rebuild the checked-in, synthesized English reference recordings on Windows.
# Output is source-controlled PCM, so app playback never needs a speech provider.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$audioRoot = Join-Path $PSScriptRoot '../mobile/assets/practice-audio/reference'
New-Item -ItemType Directory -Force -Path $audioRoot | Out-Null
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice.SelectVoice('Microsoft Zira Desktop')
$clips = @{
  'ship' = 'ship'; 'sheep' = 'sheep';
  'dictation' = 'I usually take the train to work.';
  'speaker-a' = 'Excuse me.'; 'speaker-b' = 'Sure! How can I help you?';
  'conversation' = 'Excuse me. Sure! How can I help you?';
  'phrase' = 'I would like some tea.'; 'thought' = 'thought'
}
try {
  foreach ($id in $clips.Keys) {
    $voice.SetOutputToWaveFile((Join-Path $audioRoot "$id.wav"))
    $voice.Speak($clips[$id])
    $voice.SetOutputToNull()
    $escaped = [System.Security.SecurityElement]::Escape($clips[$id])
    $paused = $escaped -replace '([.!?])\s+', '$1<break time="800ms"/>'
    $voice.SetOutputToWaveFile((Join-Path $audioRoot "$id-pauses.wav"))
    $voice.SpeakSsml('<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">'+$paused+'</speak>')
    $voice.SetOutputToNull()
  }
} finally { $voice.Dispose() }
