import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { playAudio, stopAudio } from "../utils/audioService";
import { getNoteById, deleteNote } from "../utils/storageService";

export default function NoteDetailScreen({ route, navigation }) {
  const { noteId } = route.params;
  const [note, setNote] = useState(null);
  const [sound, setSound] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNote();
    return () => {
      // Cleanup sound on unmount
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [noteId]);

  const loadNote = async () => {
    try {
      const noteData = await getNoteById(noteId);
      if (noteData) {
        setNote(noteData);
      } else {
        Alert.alert("Error", "Note not found");
        navigation.goBack();
      }
    } catch (error) {
      Alert.alert("Error", "Failed to load note");
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handlePlay = async () => {
    if (!note || !note.audioUri) {
      Alert.alert("Error", "Audio file not found");
      return;
    }

    try {
      if (isPlaying && sound) {
        // Stop playback
        await stopAudio(sound);
        setSound(null);
        setIsPlaying(false);
      } else {
        // Start playback
        setIsPlaying(true);
        const audioSound = await playAudio(note.audioUri, setSound);
        
        // Set up playback status listener
        audioSound.setOnPlaybackStatusUpdate((status) => {
          if (status.didJustFinish) {
            setIsPlaying(false);
            setSound(null);
          }
        });
      }
    } catch (error) {
      setIsPlaying(false);
      Alert.alert("Error", "Failed to play audio: " + error.message);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete Note",
      "Are you sure you want to delete this note?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              if (sound) {
                await stopAudio(sound);
              }
              await deleteNote(noteId);
              navigation.goBack();
            } catch (error) {
              Alert.alert("Error", "Failed to delete note");
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!note) {
    return null;
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>{note.title}</Text>
          <Text style={styles.date}>{formatDate(note.createdAt)}</Text>
        </View>

        <View style={styles.transcriptionContainer}>
          <Text style={styles.transcription}>{note.transcription}</Text>
        </View>

        <View style={styles.actionsContainer}>
          <TouchableOpacity
            style={[styles.actionButton, isPlaying ? styles.stopButton : styles.playButton]}
            onPress={handlePlay}
          >
            <Text style={styles.actionButtonText}>
              {isPlaying ? "⏸ Stop" : "▶ Play Recording"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.deleteButton]}
            onPress={handleDelete}
          >
            <Text style={styles.actionButtonText}>🗑 Delete</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  centerContent: {
    justifyContent: "center",
    alignItems: "center",
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#333",
    marginBottom: 8,
  },
  date: {
    fontSize: 14,
    color: "#999",
  },
  transcriptionContainer: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 12,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  transcription: {
    fontSize: 16,
    color: "#333",
    lineHeight: 24,
  },
  actionsContainer: {
    gap: 12,
  },
  actionButton: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  playButton: {
    backgroundColor: "#007AFF",
  },
  stopButton: {
    backgroundColor: "#FF9500",
  },
  deleteButton: {
    backgroundColor: "#FF3B30",
  },
  actionButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});

