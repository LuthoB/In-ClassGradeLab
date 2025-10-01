// screens/TasksScreen.js
import React, { useState, useEffect, useContext } from 'react';
import { View, Text, FlatList, TextInput, Button, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { collection, onSnapshot, addDoc, deleteDoc, doc, runTransaction, query } from 'firebase/firestore';
import { db } from '../firebase';
import { ProjectContext } from '../context/ProjectContext';

export default function TasksScreen({ navigation }) {
  const { selectedProject } = useContext(ProjectContext);
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Trick Requirement: Navigate back if project is deleted
  useEffect(() => {
    if (!selectedProject) return;

    const projectDocRef = doc(db, 'projects', selectedProject.id);
    const unsubscribeProject = onSnapshot(projectDocRef, (doc) => {
      if (!doc.exists()) {
        Alert.alert("Project Deleted", "This project has been removed.", [
          { text: "OK", onPress: () => navigation.goBack() }
        ]);
      }
    });

    return () => unsubscribeProject();
  }, [selectedProject, navigation]);

  // Fetch tasks for the selected project
  useEffect(() => {
    if (!selectedProject) return;

    const tasksCollectionRef = collection(db, 'projects', selectedProject.id, 'tasks');
    const q = query(tasksCollectionRef);
    const unsubscribeTasks = onSnapshot(q, (querySnapshot) => {
      const tasksData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setTasks(tasksData);
    });

    return () => unsubscribeTasks();
  }, [selectedProject]);

  const handleAddTask = async () => {
    if (newTask.trim() === '' || !selectedProject) return;

    setIsSubmitting(true);

    const projectDocRef = doc(db, 'projects', selectedProject.id);
    const tasksCollectionRef = collection(projectDocRef, 'tasks');

    try {
      await runTransaction(db, async (transaction) => {
        const projectDoc = await transaction.get(projectDocRef);
        if (!projectDoc.exists()) {
          throw "Project does not exist!";
        }
        const new_task_count = (projectDoc.data().taskCount || 0) + 1;
        transaction.update(projectDocRef, { taskCount: new_task_count });
        
        // Firestore automatically creates a document reference with an ID
        const newTaskRef = doc(tasksCollectionRef);
        transaction.set(newTaskRef, { name: newTask.trim() });
      });
      setNewTask('');
    } catch (e) {
      console.error("Transaction failed: ", e);
      Alert.alert("Error", "Could not add task.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!selectedProject) return;

    setIsSubmitting(true);

    const projectDocRef = doc(db, 'projects', selectedProject.id);
    const taskDocRef = doc(projectDocRef, 'tasks', taskId);

    try {
      await runTransaction(db, async (transaction) => {
        const projectDoc = await transaction.get(projectDocRef);
        if (!projectDoc.exists()) {
          throw "Project does not exist!";
        }
        const new_task_count = Math.max(0, (projectDoc.data().taskCount || 0) - 1);
        transaction.update(projectDocRef, { taskCount: new_task_count });
        transaction.delete(taskDocRef);
      });
    } catch (e) {
      console.error("Transaction failed: ", e);
      Alert.alert("Error", "Could not delete task.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!selectedProject) {
    return (
      <View style={styles.container}>
        <Text>Please select a project first.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Add a new task"
          value={newTask}
          onChangeText={setNewTask}
        />
        <Button title={isSubmitting ? "Adding..." : "Add"} onPress={handleAddTask} disabled={isSubmitting} />
      </View>
      {tasks.length === 0 ? (
        <Text style={styles.noTasksText}>No tasks found for this project.</Text>
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.taskItem}>
              <Text style={styles.taskName}>{item.name}</Text>
              <TouchableOpacity onPress={() => handleDeleteTask(item.id)} disabled={isSubmitting}>
                <Text style={styles.deleteButton}>Delete</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 10, backgroundColor: '#fff' },
  inputContainer: { flexDirection: 'row', marginBottom: 20 },
  input: { flex: 1, borderColor: 'gray', borderWidth: 1, marginRight: 10, padding: 8, borderRadius: 5 },
  taskItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: '#eee' },
  taskName: { fontSize: 16 },
  deleteButton: { color: 'red' },
  noTasksText: { textAlign: 'center', marginTop: 20, fontSize: 16, color: 'gray' },
});