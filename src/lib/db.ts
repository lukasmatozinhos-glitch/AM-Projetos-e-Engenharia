import { 
  collection, 
  doc, 
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  getDocs,
  writeBatch
} from "firebase/firestore";
import { db, auth } from "./firebase";
import { PlannerBucket, PlannerTask, UserProfile, ChatMessage } from "../types";

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Firestore Collections refs
const bucketsCol = collection(db, "buckets");
const tasksCol = collection(db, "tasks");
const usersCol = collection(db, "users");
const chatCol = collection(db, "chat");

// Seed default buckets if none exist
export async function seedDefaultDataIfEmpty() {
  try {
    const bucketsSnapshot = await getDocs(bucketsCol);
    if (bucketsSnapshot.empty) {
      console.log("Seeding default Planner buckets...");
      const batch = writeBatch(db);
      
      // Create default buckets
      const defaultBuckets: PlannerBucket[] = [
        { id: "b1", name: "A Fazer", order: 1 },
        { id: "b2", name: "Em Andamento", order: 2 },
        { id: "b3", name: "Revisão", order: 3 },
        { id: "b4", name: "Concluído", order: 4 }
      ];

      defaultBuckets.forEach(b => {
        const bRef = doc(bucketsCol, b.id);
        batch.set(bRef, b);
      });

      // Create a demo user profile
      const demoUserRef = doc(usersCol, "demo-user");
      const demoUser: UserProfile = {
        uid: "demo-user",
        email: "demo@planner.com",
        displayName: "Amanda Melo",
        photoURL: "https://api.dicebear.com/7.x/avataaars/svg?seed=Amanda",
        role: "Coordenadora de Projetos",
        createdAt: new Date().toISOString()
      };
      batch.set(demoUserRef, demoUser);

      // Create a pre-seeded CEO profile for Lucas Matozinhos Santos
      const lucasUserRef = doc(usersCol, "lucas-ceo");
      const lucasUser: UserProfile = {
        uid: "lucas-ceo",
        email: "lukasmatozinhos3@gmail.com",
        displayName: "Lucas Matozinhos Santos",
        photoURL: "https://api.dicebear.com/7.x/avataaars/svg?seed=Felipe",
        role: "CEO",
        createdAt: new Date().toISOString()
      };
      batch.set(lucasUserRef, lucasUser);

      // Create a few default tasks
      const defaultTasks: Omit<PlannerTask, 'id'>[] = [
        {
          title: "Compatibilização Hidráulica x Estrutural",
          description: "Revisar prumadas de esgoto do bloco B e verificar se há conflito com as vigas principais. Reunião agendada com engenheiro calculista.",
          bucketId: "b1",
          assigneeId: "demo-user",
          priority: "Urgente",
          status: "Não Iniciado",
          startDate: new Date().toISOString().split('T')[0],
          dueDate: new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0], // 3 days from now
          checklist: [
            { id: "ch1", text: "Marcar reunião de alinhamento", completed: true },
            { id: "ch2", text: "Gerar relatório de interferências Navisworks", completed: false },
            { id: "ch3", text: "Validar com o calculista as soluções", completed: false }
          ],
          comments: [
            {
              id: "com1",
              userId: "demo-user",
              userName: "Amanda Melo",
              userPhoto: "https://api.dicebear.com/7.x/avataaars/svg?seed=Amanda",
              text: "Precisamos resolver isso antes de concretar a laje do 3º pavimento!",
              createdAt: new Date().toISOString()
            }
          ],
          labels: ["Engenharia", "Estrutural", "Urgente"],
          createdAt: new Date().toISOString(),
          order: 1
        },
        {
          title: "Layout de Interiores - Cozinha Mansão Joá",
          description: "Finalizar modulação dos armários Ornare e detalhamento de tomadas na bancada da ilha.",
          bucketId: "b2",
          assigneeId: "demo-user",
          priority: "Média",
          status: "Em Andamento",
          startDate: new Date().toISOString().split('T')[0],
          dueDate: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0], // 7 days from now
          checklist: [
            { id: "ch4", text: "Validar medidas in loco", completed: true },
            { id: "ch5", text: "Definir marcas de eletrodomésticos", completed: true },
            { id: "ch6", text: "Modelar armários em 3D", completed: false }
          ],
          comments: [],
          labels: ["Design", "Interiores"],
          createdAt: new Date().toISOString(),
          order: 1
        }
      ];

      defaultTasks.forEach((t, index) => {
        const tRef = doc(tasksCol, `task-${index + 1}`);
        batch.set(tRef, { ...t, id: `task-${index + 1}` });
      });

      await batch.commit();
      console.log("Database seeded successfully!");
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "seedDefaultData");
  }
}

// Subscribe to buckets
export function subscribeBuckets(onUpdate: (buckets: PlannerBucket[]) => void, onError?: (error: any) => void) {
  const q = query(bucketsCol, orderBy("order", "asc"));
  return onSnapshot(q, (snapshot) => {
    const buckets: PlannerBucket[] = [];
    snapshot.forEach((doc) => {
      buckets.push(doc.data() as PlannerBucket);
    });
    onUpdate(buckets);
  }, (error) => {
    if (onError) {
      onError(error);
    } else {
      handleFirestoreError(error, OperationType.LIST, "buckets");
    }
  });
}

// Subscribe to tasks
export function subscribeTasks(onUpdate: (tasks: PlannerTask[]) => void, onError?: (error: any) => void) {
  const q = query(tasksCol, orderBy("order", "asc"));
  return onSnapshot(q, (snapshot) => {
    const tasks: PlannerTask[] = [];
    snapshot.forEach((doc) => {
      tasks.push(doc.data() as PlannerTask);
    });
    onUpdate(tasks);
  }, (error) => {
    if (onError) {
      onError(error);
    } else {
      handleFirestoreError(error, OperationType.LIST, "tasks");
    }
  });
}

// Subscribe to all user profiles
export function subscribeUsers(onUpdate: (users: UserProfile[]) => void, onError?: (error: any) => void) {
  return onSnapshot(usersCol, (snapshot) => {
    const users: UserProfile[] = [];
    snapshot.forEach((doc) => {
      users.push(doc.data() as UserProfile);
    });

    // Filter out static lucas-ceo if he registered with a real Firebase Auth account (different UID but same email)
    const realLucas = users.find(u => u.uid !== 'lucas-ceo' && (u.email?.toLowerCase() === 'lukasmatozinhos3@gmail.com' || u.email?.toLowerCase() === 'lukasmatozinhos@gmail.com'));
    const filteredUsers = realLucas 
      ? users.filter(u => u.uid !== 'lucas-ceo')
      : users;

    onUpdate(filteredUsers);
  }, (error) => {
    if (onError) {
      onError(error);
    } else {
      handleFirestoreError(error, OperationType.LIST, "users");
    }
  });
}

// Add user profile
export async function upsertUserProfile(user: UserProfile) {
  const userRef = doc(db, "users", user.uid);
  try {
    await setDoc(userRef, {
      ...user,
      createdAt: user.createdAt || new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

// Delete user profile
export async function deleteUserProfile(uid: string) {
  try {
    await deleteDoc(doc(db, "users", uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

// Add Bucket
export async function addBucket(name: string, order: number) {
  const id = "bucket_" + Math.random().toString(36).substring(2, 9);
  const newBucket: PlannerBucket = { id, name, order };
  try {
    await setDoc(doc(db, "buckets", id), newBucket);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `buckets/${id}`);
    throw error;
  }
}

// Update Bucket
export async function updateBucket(id: string, updates: Partial<PlannerBucket>) {
  try {
    await updateDoc(doc(db, "buckets", id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `buckets/${id}`);
  }
}

// Delete Bucket
export async function deleteBucket(id: string) {
  try {
    await deleteDoc(doc(db, "buckets", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `buckets/${id}`);
  }
}

// Add Task
export async function addTask(task: Omit<PlannerTask, 'id' | 'createdAt'>) {
  const id = "task_" + Math.random().toString(36).substring(2, 9);
  const newTask: PlannerTask = {
    ...task,
    id,
    createdAt: new Date().toISOString()
  };
  try {
    await setDoc(doc(db, "tasks", id), newTask);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tasks/${id}`);
    throw error;
  }
}

// Update Task
export async function updateTask(id: string, updates: Partial<PlannerTask>) {
  try {
    await updateDoc(doc(db, "tasks", id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tasks/${id}`);
  }
}

// Delete Task
export async function deleteTask(id: string) {
  try {
    await deleteDoc(doc(db, "tasks", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tasks/${id}`);
  }
}

// Add Chat Message
export async function addChatMessage(text: string, userId: string, userName: string, userPhoto?: string) {
  const id = "msg_" + Math.random().toString(36).substring(2, 9);
  const newMessage: ChatMessage = {
    id,
    userId,
    userName,
    userPhoto,
    text,
    createdAt: new Date().toISOString()
  };
  try {
    await setDoc(doc(db, "chat", id), newMessage);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chat/${id}`);
    throw error;
  }
}

// Subscribe to Chat Messages
export function subscribeChatMessages(onUpdate: (messages: ChatMessage[]) => void, onError?: (error: any) => void) {
  const q = query(chatCol, orderBy("createdAt", "asc"));
  return onSnapshot(q, (snapshot) => {
    const messages: ChatMessage[] = [];
    snapshot.forEach((doc) => {
      messages.push(doc.data() as ChatMessage);
    });
    onUpdate(messages);
  }, (error) => {
    if (onError) {
      onError(error);
    } else {
      handleFirestoreError(error, OperationType.LIST, "chat");
    }
  });
}

// Delete Chat Message
export async function deleteChatMessage(id: string) {
  try {
    await deleteDoc(doc(db, "chat", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chat/${id}`);
    throw error;
  }
}

