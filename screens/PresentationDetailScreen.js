import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "@presentations";

export default function PresentationDetailScreen({ route, navigation }) {
  const { presentation, isNew } = route.params || {};
  const [isEditing, setIsEditing] = useState(isNew || false);
  const [title, setTitle] = useState(presentation?.title || "");
  const [script, setScript] = useState(presentation?.script || "");
  const [originalTitle, setOriginalTitle] = useState(presentation?.title || "");
  const [originalScript, setOriginalScript] = useState(
    presentation?.script || ""
  );

  const handleSave = useCallback(async () => {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      let presentations = data ? JSON.parse(data) : [];

      const updatedPresentation = {
        ...presentation,
        title: title || "Untitled Presentation",
        script: script,
        lastModified: new Date().toISOString(),
      };

      if (isNew) {
        presentations.push(updatedPresentation);
      } else {
        const index = presentations.findIndex((p) => p.id === presentation.id);
        if (index !== -1) {
          presentations[index] = updatedPresentation;
        }
      }

      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(presentations));
      setOriginalTitle(title);
      setOriginalScript(script);
      setIsEditing(false);
      if (isNew) {
        Alert.alert("Success", "Presentation saved!");
        navigation.goBack();
      }
    } catch (error) {
      console.error("Error saving presentation:", error);
      Alert.alert("Error", "Failed to save presentation");
    }
  }, [presentation, isNew, title, script, navigation]);

  const handleCancel = useCallback(() => {
    setTitle(originalTitle);
    setScript(originalScript);
    setIsEditing(false);
    if (isNew) {
      navigation.goBack();
    }
  }, [originalTitle, originalScript, isNew, navigation]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => {
        if (isEditing) {
          return (
            <View style={styles.headerButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleCancel}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          );
        } else {
          return (
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => setIsEditing(true)}
            >
              <Text style={styles.editButtonText}>Edit</Text>
            </TouchableOpacity>
          );
        }
      },
    });
  }, [isEditing, handleSave, handleCancel, navigation]);

  const handleDelete = () => {
    Alert.alert(
      "Delete Presentation",
      "Are you sure you want to delete this presentation?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const data = await AsyncStorage.getItem(STORAGE_KEY);
              let presentations = data ? JSON.parse(data) : [];
              presentations = presentations.filter(
                (p) => p.id !== presentation.id
              );
              await AsyncStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(presentations)
              );
              navigation.goBack();
            } catch (error) {
              console.error("Error deleting presentation:", error);
              Alert.alert("Error", "Failed to delete presentation");
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <View style={styles.content}>
          <View style={styles.titleContainer}>
            {/* <Text style={styles.label}>Title</Text> */}
            {isEditing ? (
              <TextInput
                style={styles.titleInput}
                value={title}
                onChangeText={setTitle}
                placeholder="Enter presentation title"
                placeholderTextColor="#999"
                autoFocus={isNew}
              />
            ) : (
              <Text style={styles.titleText}>
                {title || "Untitled Presentation"}
              </Text>
            )}
          </View>

          <View style={styles.scriptContainer}>
            {/* <Text style={styles.label}>Script</Text> */}
            {isEditing ? (
              <TextInput
                style={styles.scriptInput}
                value={script}
                onChangeText={setScript}
                placeholder="Write your presentation script here..."
                placeholderTextColor="#999"
                multiline
                textAlignVertical="top"
              />
            ) : (
              <Text style={styles.scriptText}>
                {script ||
                  "No script content yet. Tap Edit to add your script."}
              </Text>
            )}
          </View>

          {!isNew && isEditing && (
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleDelete}
            >
              <Text style={styles.deleteButtonText}>Delete Presentation</Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  titleContainer: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  titleInput: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 8,
    fontSize: 18,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  scriptContainer: {
    flex: 1,
  },
  scriptInput: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 8,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    minHeight: 300,
  },
  headerButtons: {
    flexDirection: "row",
    alignItems: "center",
  },
  editButton: {
    marginRight: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editButtonText: {
    color: "#007AFF",
    fontSize: 16,
    fontWeight: "600",
  },
  cancelButton: {
    marginRight: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cancelButtonText: {
    color: "#666",
    fontSize: 16,
    fontWeight: "600",
  },
  saveButton: {
    marginRight: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  saveButtonText: {
    color: "#007AFF",
    fontSize: 16,
    fontWeight: "600",
  },
  titleText: {
    fontSize: 24,
    fontWeight: "600",
    color: "#333",
    marginTop: 8,
  },
  scriptText: {
    fontSize: 16,
    color: "#333",
    lineHeight: 24,
    marginTop: 8,
  },
  deleteButton: {
    marginTop: 24,
    padding: 16,
    backgroundColor: "#FF3B30",
    borderRadius: 8,
    alignItems: "center",
  },
  deleteButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
