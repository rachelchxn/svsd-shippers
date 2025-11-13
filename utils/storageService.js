import AsyncStorage from "@react-native-async-storage/async-storage";

const NOTES_KEY = "@voice_notes:notes";

// Get all notes
export async function getAllNotes() {
  try {
    const jsonValue = await AsyncStorage.getItem(NOTES_KEY);
    return jsonValue != null ? JSON.parse(jsonValue) : [];
  } catch (error) {
    console.error("Error loading notes:", error);
    return [];
  }
}

// Save a new note
export async function saveNote(note) {
  try {
    const notes = await getAllNotes();
    const newNote = {
      id: Date.now().toString(),
      ...note,
      createdAt: new Date().toISOString(),
    };
    notes.unshift(newNote); // Add to beginning of array
    await AsyncStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    return newNote;
  } catch (error) {
    console.error("Error saving note:", error);
    throw error;
  }
}

// Delete a note
export async function deleteNote(noteId) {
  try {
    const notes = await getAllNotes();
    const filteredNotes = notes.filter((note) => note.id !== noteId);
    await AsyncStorage.setItem(NOTES_KEY, JSON.stringify(filteredNotes));
    return true;
  } catch (error) {
    console.error("Error deleting note:", error);
    throw error;
  }
}

// Get a single note by ID
export async function getNoteById(noteId) {
  try {
    const notes = await getAllNotes();
    return notes.find((note) => note.id === noteId) || null;
  } catch (error) {
    console.error("Error getting note:", error);
    return null;
  }
}

