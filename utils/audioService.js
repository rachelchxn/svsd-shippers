import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";

// Request audio permissions
export async function requestAudioPermissions() {
  try {
    const { status } = await Audio.requestPermissionsAsync();
    return status === "granted";
  } catch (error) {
    console.error("Error requesting audio permissions:", error);
    return false;
  }
}

// Start recording audio
export async function startRecording(setRecording) {
  try {
    const hasPermission = await requestAudioPermissions();
    if (!hasPermission) {
      throw new Error("Audio permission not granted");
    }

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });

    const { recording } = await Audio.Recording.createAsync(
      Audio.RecordingOptionsPresets.HIGH_QUALITY
    );

    setRecording(recording);
    return recording;
  } catch (error) {
    console.error("Failed to start recording:", error);
    throw error;
  }
}

// Stop recording and get the URI
export async function stopRecording(recording) {
  if (!recording) return null;

  try {
    await recording.stopAndUnloadAsync();
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
    });
    const uri = recording.getURI();
    return uri;
  } catch (error) {
    console.error("Failed to stop recording:", error);
    throw error;
  }
}

// Play audio from URI
export async function playAudio(uri, setSound) {
  try {
    const { sound } = await Audio.Sound.createAsync({ uri });
    setSound(sound);
    await sound.playAsync();
    return sound;
  } catch (error) {
    console.error("Failed to play audio:", error);
    throw error;
  }
}

// Stop playing audio
export async function stopAudio(sound) {
  if (sound) {
    try {
      await sound.stopAsync();
      await sound.unloadAsync();
    } catch (error) {
      console.error("Failed to stop audio:", error);
    }
  }
}

// Transcribe audio using a transcription service
// 
// NOTE: This is currently a placeholder. To enable real transcription, integrate with one of these services:
//
// Option 1: AssemblyAI (Recommended for React Native)
//   - Sign up at https://www.assemblyai.com/
//   - Install: npm install assemblyai
//   - Example:
//     import { AssemblyAI } from 'assemblyai';
//     const client = new AssemblyAI({ apiKey: 'YOUR_API_KEY' });
//     const audioData = await FileSystem.readAsStringAsync(audioUri, {
//       encoding: FileSystem.EncodingType.Base64,
//     });
//     const transcript = await client.transcripts.transcribe({ audio: audioData });
//     return transcript.text;
//
// Option 2: Google Cloud Speech-to-Text
//   - Enable API and get credentials
//   - Use @google-cloud/speech package
//
// Option 3: AWS Transcribe
//   - Use AWS SDK for JavaScript
//
// Option 4: OpenAI Whisper API
//   - Use OpenAI API with audio file
//
export async function transcribeAudio(audioUri) {
  try {
    // TODO: Replace this placeholder with actual transcription service integration
    // See comments above for integration options
    
    // Placeholder: Return a mock transcription after a delay
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve("This is a placeholder transcription. Please integrate a transcription service (AssemblyAI, Google Cloud Speech-to-Text, AWS Transcribe, or OpenAI Whisper) in utils/audioService.js to get real transcriptions.");
      }, 1000);
    });
  } catch (error) {
    console.error("Failed to transcribe audio:", error);
    throw error;
  }
}

