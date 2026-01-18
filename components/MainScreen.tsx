import React, { useState, useEffect } from "react";
import * as Haptics from 'expo-haptics';
import KeyEvent from 'react-native-keyevent';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library';
import { Audio as ExpoAudio } from 'expo-av';




import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  PermissionsAndroid,
  Platform,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as DocumentPicker from "expo-document-picker";
import * as Speech from "expo-speech";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";


const BACKEND_URL = "http://10.167.28.182:8000/summarize-pdf"; 

interface KeyEventProps {
  keyCode: number;
  action: number;
}

const MainScreen = () => {
  const [summary, setSummary] = useState("Your document summary will appear here..");
  const [fileName, setFileName] = useState("Tap here to select a file");
  const [recognizedText, setRecognizedText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [pdfFile, setPdfFile] = useState<any>(null); 
  const [loading, setLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  // This keeps track of the active sound object
const [activeSound, setActiveSound] = useState<ExpoAudio.Sound | null>(null);
const [query, setQuery] = useState('');

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const requestMicPermission = async () => {
    if (Platform.OS === "android") {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: "Microphone Permission",
          message: "Optic AI needs microphone access for voice navigation.",
          buttonPositive: "OK",
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
    return true;
  };

  const handlePhysicalButtonPress = async () => {
  // Check if anything is currently making noise
  const speaking = await Speech.isSpeakingAsync();
  
  if (speaking || activeSound) {
    // STOP EVERYTHING if the app is talking
    console.log("🛑 Stopping Audio and Opening Mic");
    Speech.stop();
    await stopAndUnloadSound();
    setIsSpeaking(false);
    
    
    return; 
  }

  
  if (isListening) {
    setIsListening(false);
    ExpoSpeechRecognitionModule.stop();
  } else {
    startListening();
  }
};

  
  useEffect(() => {
  const listener = KeyEvent.onKeyDownListener((keyEvent: any) => {
    if (keyEvent.keyCode === 24 || keyEvent.keyCode === 25) {
      handlePhysicalButtonPress();
    }
  });

  return () => {
    KeyEvent.removeKeyDownListener();
  };
}, [isListening, isSpeaking]); 
  

  const handleUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets?.length) {
        const selected = result.assets[0];
        setPdfFile(selected); 
        setFileName(selected.name);
        
        Speech.speak(`You selected ${selected.name}`);
      }
    } catch (err) {
      console.error("Document picker error:", err);
      Alert.alert("Error", "Could not open document picker.");
    }
  };

  const handleGenerateSummary = async (userQuery: string = "Summarize this document") => {
    await stopAndUnloadSound();
    setLoading(true);
    const formData = new FormData();
    formData.append("prompt", userQuery);

    if (pdfFile) {
      formData.append("file", {
        uri: pdfFile.uri,
        name: pdfFile.name || "document.pdf",
        type: "application/pdf",
      } as any);
    }

    try {
      const response = await fetch(BACKEND_URL, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
          const errorData = await response.json();
          console.log("Server Error Detail:", errorData);
          throw new Error("Server error");
      }

      const data = await response.json();
      console.log("Backend Response:", data);
      setSummary(data.summary);
      setAudioUrl(data.audio_url);
      if (data.audio_url) {
      setAudioUrl(data.audio_url);
      console.log("🔗 URL Saved:", data.audio_url);
      }
      Speech.speak(data.summary);
    } catch (err) {
      console.error("Fetch Error:", err);
      Speech.speak("I couldn't process that. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

const handlePlaySummary = () => {
  if (summary && summary !== "Your document summary will appear here..") {
    setIsSpeaking(true);
    Speech.speak(summary, {
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false)
    });
  }
};

const handleDownload = async () => {
  try {
    const { status } = await MediaLibrary.requestPermissionsAsync();
    if (status !== 'granted') {
      Speech.speak("Permission denied.");
      return;
    }

    if (!audioUrl) {
      Speech.speak("Please generate a summary first.");
      return;
    }

    let safePath = FileSystem.documentDirectory || FileSystem.cacheDirectory;
    
    // --- ROBUST NAMING ENGINE ---
    
    // 1. Get the Raw Source: Priority is the Voice Query, then PDF Name
    let rawName = "Summary";
    
    if (recognizedText && recognizedText.trim().length > 3) {
      rawName = recognizedText.trim();
    } else if (pdfFile && pdfFile.name) {
      rawName = pdfFile.name.replace(".pdf", "");
    }

    // 2. The Sanitizer: This prevents [Error: Illegal characters] on Android
    // It replaces everything that isn't a letter or number with an underscore
    const sanitizedName = rawName
      .substring(0, 30) // Keep it short for the OS
      .replace(/[^a-zA-Z0-9]/g, "_") 
      .replace(/_{2,}/g, "_"); // Remove double underscores

    // 3. The unique ID: Adds 4 digits of the current time
    const finalFileName = `${sanitizedName}_${Date.now().toString().slice(-4)}.mp3`;
    const destination = safePath + finalFileName;

    Speech.speak(`Saving as ${rawName}`);

    const downloadObject = FileSystem.createDownloadResumable(audioUrl, destination);
    const result = await downloadObject.downloadAsync();

    if (result && result.uri) {
      Speech.speak("Download complete.");
      await MediaLibrary.createAssetAsync(result.uri);
      await Sharing.shareAsync(result.uri);
    }
  } catch (error) {
    console.error("Naming/Download Error:", error);
    Speech.speak("Storage failed.");
  }
};
const playFileByIndex = async (index: number) => {
  try {
    
    await stopAndUnloadSound(); 
    
    const FS = FileSystem as any;
    const folder = FS.documentDirectory || FS.cacheDirectory;
    const files = await FileSystem.readDirectoryAsync(folder);
    const audioFiles = files.filter((f: string) => f.endsWith('.mp3'));

    if (audioFiles[index]) {
      const fileUri = folder + audioFiles[index];
      
      
      const { sound } = await ExpoAudio.Sound.createAsync(
        { uri: fileUri }, 
        { shouldPlay: true }
      );
      setActiveSound(sound);
      
      
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Speech.speak("I couldn't find that file number.");
    }
  } catch (error) {
    console.error(error);
    Speech.speak("Error playing this file.");
  }
};

const startVoiceNavigation = async () => {
  try {
    await stopAndUnloadSound(); 
    Speech.stop(); 

    const FS = FileSystem as any;
    const folder = FS.documentDirectory || FS.cacheDirectory;
    const files = await FileSystem.readDirectoryAsync(folder);
    const audioFiles = files.filter((f: string) => f.endsWith('.mp3'));

    if (audioFiles.length === 0) {
      Speech.speak("Your library is empty.");
      return;
    }

    
    Speech.speak(`You have ${audioFiles.length} summaries.`, {
      onDone: () => {
        
        (async () => {
          for (let i = 0; i < audioFiles.length; i++) {
            const displayName = audioFiles[i].replace(".mp3", "").replace(/_/g, " ");
            await new Promise((resolve) => {
              Speech.speak(`Number ${i + 1}: ${displayName}`, { onDone: () => resolve(true) });
            });
          }

          await sleep(500);
          
          Speech.speak("Which number would you like to hear?", {
            onDone: () => {
              setIsListening(true);
              ExpoSpeechRecognitionModule.start({ lang: "en-US" });
            }
          });
        })();
      }
    });
  } catch (error) {
    Speech.speak("I had trouble reading the library.");
  }
};

const openSavedFiles = async () => {
  try {
    
    await stopAndUnloadSound();
    
    Speech.speak("Opening library.");

    const result = await DocumentPicker.getDocumentAsync({
      type: 'audio/mpeg',
      copyToCacheDirectory: true
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const selectedUri = result.assets[0].uri;

      

      
      const { sound } = await ExpoAudio.Sound.createAsync(
        { uri: selectedUri },
        { shouldPlay: true }
      );

      
      setActiveSound(sound);
      
      Speech.speak("Playing selected summary.");

      await sleep(1800);

      
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setActiveSound(null);
        }
      });

    }
  } catch (error) {
    console.error(error);
    Speech.speak("Error accessing files.");
  }
};



const stopAndUnloadSound = async () => {
  if (activeSound) {
    try {
      // 1. Check the current status of the sound
      const status = await activeSound.getStatusAsync();
      
      // 2. Only stop/unload if the sound is actually loaded
      if (status.isLoaded) {
        await activeSound.stopAsync();
        await activeSound.unloadAsync();
        console.log("✅ Audio successfully cleaned up.");
      }
    } catch (error) {
      // We don't need to alert the user for this, just log it internally
      console.log("Skipping cleanup: Sound was already unloaded.");
    } finally {
      // 3. Always reset the state to null so the app knows it's empty
      setActiveSound(null);
    }
  }
};


// const handleFiles = async () => {
//   try {
//     // 1. Get the directory (with fallback)
//     const docDir = (FileSystem as any).documentDirectory || (FileSystem as any).cacheDirectory;

//     if (!docDir) {
//       Speech.speak("I can't find your saved files folder right now.");
//       return;
//     }

//     // 2. Ensure the folder exists before trying to read it
//     const folderInfo = await FileSystem.getInfoAsync(docDir);
//     if (!folderInfo.exists) {
//       // If it doesn't exist, there are definitely no files yet
//       Speech.speak("Your library is currently empty.");
//       return;
//     }

//     // 3. Read the directory
//     const files = await (FileSystem as any).readDirectoryAsync(docDir);
    
//     // Filter to only show our MP3 summaries
//     const audioFiles = files.filter((f: string) => f.endsWith('.mp3'));

//     if (audioFiles.length === 0) {
//       Speech.speak("You haven't saved any summaries yet.");
//     } else {
//       Speech.speak(`You have ${audioFiles.length} saved audio summaries.`);
//       // For the demo, show the list on screen too
//     
//     }
//   } catch (error) {
//     console.error("Files Error:", error);
//     Speech.speak("I had trouble opening your library.");
//   }
// };

  const processCommand = (command: string) => {
    const lower = command.toLowerCase();
    setRecognizedText(command);
    
    if (lower.includes("back") || lower.includes("exit") || lower.includes("home") || lower.includes("cancel")) {
    stopListening(); 
    return;
  }
    console.log("🎤 Final Command Processing:", lower);

    if (lower.includes("upload")) {
      Speech.speak("Opening document picker.");
      handleUpload();
    }
    else if (lower.includes("play") || lower.includes("read") || lower.includes("speak")) {
    // Now it won't conflict with the microphone
    handlePlaySummary();
    }
    else if (lower.includes("remove") || lower.includes("clear") || lower.includes("delete")) {
    setPdfFile(null);
    setFileName("Tap here to select a file");
    setSummary("Your document summary will appear here..");
    Speech.speak("Document removed and screen cleared.");
    console.log("🗑️ Document state cleared");
    } 
    else if (lower.includes("play") || lower.includes("read") || lower.includes("speak")) {
      handlePlaySummary();
    } 
    else if (lower.includes("download") || lower.includes("save")) {
    handleDownload(); 
    }
    else if (lower.includes("file") || lower.includes("folder") || lower.includes("library")) {
  console.log("🎤 Voice command: Starting Library Narration");
  startVoiceNavigation(); 
}
    else {
      handleGenerateSummary(command); 
    }
  };

  const startListening = async () => {
  const { status } = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
  if (status !== "granted") return;

  try {
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    setIsListening(true);
    ExpoSpeechRecognitionModule.start({
      lang: "en-US",
      interimResults: false, 
    });
  } catch (err) {
    console.error("Mic Error:", err);
  }
};

  const stopListening = async () => {
  try {
    
    ExpoSpeechRecognitionModule.stop();
    setIsListening(false);
    
    
    Speech.stop(); 
    setIsSpeaking(false);
    
    
    await stopAndUnloadSound(); 
    
    Speech.speak("All actions stopped. Returning to home.");
    console.log("🛑 Global Stop Triggered");
  } catch (err) {
    console.error(err);
  }
};

  useSpeechRecognitionEvent("result", (event) => {
  const text = event.results[0]?.transcript || "";
  if (!text) return;

  setIsListening(false); 
  setRecognizedText(text);
  
  const lowerText = text.toLowerCase();
  
  // 1. Look for numbers
  const numberMatch = lowerText.match(/\d+/); 
  const wordNumbers: { [key: string]: number } = { 'one': 1, 'two': 2, 'three': 3, 'four': 4 };
  
  let selectedIndex = -1;
  if (numberMatch) {
    selectedIndex = parseInt(numberMatch[0]) - 1;
  } else {
    const word = Object.keys(wordNumbers).find(w => lowerText.includes(w));
    if (word) selectedIndex = wordNumbers[word] - 1;
  }

  
  const isExplicitSelection = lowerText.includes("number") || lowerText.split(" ").length <= 2;

  if (selectedIndex >= 0 && isExplicitSelection) {
    // This is a Library Command
    console.log("🔢 Library Navigation Triggered");
    Speech.stop();
    playFileByIndex(selectedIndex);
  } else {
    // This is an AI Query (e.g., "Summarize the first 2 pages")
    console.log("🧠 AI Query Triggered");
    processCommand(text);
  }
});
  return (
    <LinearGradient colors={["#0172B2", "#FFFFFF"]} style={styles.gradient}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.header}>Optic AI</Text>

        <View style={styles.welcomeBox}>
          <Text style={styles.welcomeText}>
            Welcome..Your assistive tool for converting long documents and speech into concise summaries
          </Text>
        </View>

        <TouchableOpacity style={styles.uploadBox} onPress={handleUpload}>
          <Text style={styles.uploadTitle}>Upload Document</Text>
          <Text style={styles.uploadFile}>{fileName}</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Summary and Audio are ready</Text>

      <View style={styles.summaryBox}>
  <Text style={styles.summaryHeader}>Summary</Text>
  {loading ? (
    <ActivityIndicator color="#fff" />
  ) : (
        <View style={{ height: 250 }}> {/* This fixed height creates the scroll area */}
      <ScrollView 
        nestedScrollEnabled={true} 
        contentContainerStyle={{ paddingBottom: 20 }}
      >
        <Text style={styles.summaryText}>{summary}</Text>
      </ScrollView>
    </View>
  )}
</View>

        <View style={styles.audioBox}>
          <Text style={styles.audioHeader}>Generated Audio</Text>
          <View style={styles.audioButtons}>
            <TouchableOpacity style={styles.audioButton} onPress={handlePlaySummary}>
              <Text style={styles.audioButtonText}>Play/Pause</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.audioButton} onPress={handleDownload}>
              <Text style={styles.audioButtonText}>Download</Text>
            </TouchableOpacity>
              <TouchableOpacity style={styles.audioButton} onPress={startVoiceNavigation}>
                <Text style={styles.audioButtonText}>Files</Text>
              </TouchableOpacity>
          </View>
        </View>

        <View style={styles.micControls}>
          <TouchableOpacity 
            style={[styles.startButton, isListening && {backgroundColor: '#5cb85c'}]} 
            onPress={startListening}
          >
            <Text style={styles.micControlText}>🎤 {isListening ? "Listening..." : "Start"}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.stopButton} onPress={stopListening}>
            <Text style={styles.micControlText}>⏹ Stop</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity 
          style={styles.generateButton} 
          onPress={() => handleGenerateSummary()}
        >
          <Text style={styles.generateButtonText}>Generate</Text>
        </TouchableOpacity>

        {recognizedText ? (
          <Text style={styles.recognizedText}>Heard: "{recognizedText}"</Text>
        ) : null}
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  container: {
    flexGrow: 1,
    padding: 20,
    alignItems: "center",
  },
  header: {
    fontSize: 26,
    fontWeight: "bold",
    color: "white",
    marginTop: 20,
  },
  welcomeBox: {
    backgroundColor: "#001a35",
    borderRadius: 10,
    padding: 15,
    marginVertical: 10,
    width: "100%",
  },
  welcomeText: {
    color: "#fff",
    fontSize: 13,
    textAlign: "center",
  },
  uploadBox: {
    borderWidth: 2,
    borderColor: "#ccc",
    borderStyle: "dashed",
    borderRadius: 10,
    padding: 30,
    marginVertical: 10,
    width: "100%",
    alignItems: "center",
  },
  uploadTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#001a35",
  },
  uploadFile: { color: "#555", marginTop: 5 },
  sectionTitle: {
    color: "#001a35",
    fontSize: 14,
    textAlign: "center",
    marginVertical: 10,
  },
  summaryBox: {
    backgroundColor: "#0b2740",
    borderRadius: 10,
    padding: 15,
    width: "100%",
    marginBottom: 10,
  },
  summaryHeader: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 5,
  },
  summaryText: {
    color: "#b0c4de",
    fontSize: 14,
    lineHeight: 20,
  },
  audioBox: {
    backgroundColor: "#f0f0f0",
    borderRadius: 10,
    padding: 10,
    width: "100%",
    marginVertical: 10,
  },
  audioHeader: {
    color: "#001a35",
    fontSize: 15,
    fontWeight: "bold",
    marginBottom: 10,
  },
  audioButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  audioButton: {
    backgroundColor: "#D9D9D9",
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 15,
  },
  audioButtonText: {
    color: "#001a35",
    fontWeight: "bold",
  },
  micControls: {
    flexDirection: "row",
    justifyContent: "space-around",
    width: "100%",
    backgroundColor: "#001a35",
    borderRadius: 10,
    padding: 15,
    marginVertical: 10,
  },
  startButton: {
    backgroundColor: "#D9D9D9",
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 30,
  },
  stopButton: {
    backgroundColor: "#ff4c4c",
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 30,
  },
  micControlText: {
    color: "#001a35",
    fontSize: 16,
    fontWeight: "bold",
  },
  generateButton: {
    backgroundColor: "#D9D9D9",
    borderRadius: 10,
    padding: 15,
    width: "100%",
    alignItems: "center",
    marginBottom: 20,
  },
  generateButtonText: {
    color: "#001a35",
    fontSize: 18,
    fontWeight: "bold",
  },
  recognizedText: {
    color: "#001a35",
    fontSize: 14,
    textAlign: "center",
  },
});

export default MainScreen;