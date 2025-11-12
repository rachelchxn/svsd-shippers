import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "@presentations";

export default function HomeScreen({ navigation }) {
  const [presentations, setPresentations] = useState([]);

  useFocusEffect(
    React.useCallback(() => {
      loadPresentations();
    }, [])
  );

  const loadPresentations = async () => {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      if (data) {
        setPresentations(JSON.parse(data));
      } else {
        // Initialize with sample presentations
        const samplePresentations = [
          {
            id: "1",
            title: "Quarterly Business Review",
            lastModified: new Date().toISOString(),
            script: "Welcome to our quarterly business review...",
          },
          {
            id: "2",
            title: "Product Launch Presentation",
            lastModified: new Date().toISOString(),
            script: "Today we're excited to introduce our latest product...",
          },
        ];
        await AsyncStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(samplePresentations)
        );
        setPresentations(samplePresentations);
      }
    } catch (error) {
      console.error("Error loading presentations:", error);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const renderPresentationItem = ({ item }) => (
    <TouchableOpacity
      style={styles.presentationCard}
      onPress={() =>
        navigation.navigate("PresentationDetail", { presentation: item })
      }
    >
      <Text style={styles.presentationTitle}>{item.title}</Text>
      <Text style={styles.presentationDate}>
        Last modified: {formatDate(item.lastModified)}
      </Text>
    </TouchableOpacity>
  );

  const handleNewPresentation = () => {
    const newPresentation = {
      id: Date.now().toString(),
      title: "New Presentation",
      lastModified: new Date().toISOString(),
      script: "",
    };
    navigation.navigate("PresentationDetail", {
      presentation: newPresentation,
      isNew: true,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={presentations}
        renderItem={renderPresentationItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No presentations yet</Text>
            <Text style={styles.emptySubtext}>
              Tap the + button to create one
            </Text>
          </View>
        }
      />
      <TouchableOpacity
        style={styles.fab}
        onPress={handleNewPresentation}
        activeOpacity={0.8}
      >
        <Text style={styles.fabIcon}>+</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#333",
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#007AFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  fabIcon: {
    color: "#fff",
    fontSize: 32,
    fontWeight: "300",
    lineHeight: 32,
  },
  listContainer: {
    padding: 16,
  },
  presentationCard: {
    backgroundColor: "#fff",
    padding: 20,
    marginBottom: 12,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  presentationTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  presentationDate: {
    fontSize: 14,
    color: "#666",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 18,
    color: "#999",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#bbb",
  },
});
