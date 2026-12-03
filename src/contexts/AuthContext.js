import React, { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import { storageService } from '../services/storageService';

const AuthContext = createContext({});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function signIn(email, password) {
    if (!supabase) {
      return { error: { message: 'Configure o arquivo .env com as chaves do Supabase.' } };
    }
    return await supabase.auth.signInWithPassword({ email: email.trim(), password });
  }

  async function signUp(email, password, displayName) {
    if (!supabase) {
      return { error: { message: 'Configure o arquivo .env com as chaves do Supabase.' } };
    }
    return await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: displayName.trim() } },
    });
  }

  async function signOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  }

  // Reautentica com a senha atual e remove permanentemente a conta no Supabase + dados locais
  async function deleteAccount(password) {
    if (!supabase || !user?.email) {
      return { error: { message: 'Conexão indisponível para excluir a conta.' } };
    }

    // 1. Confirma se a senha informada esta correta
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password,
    });

    if (authError) {
      return { error: { message: 'Senha incorreta. Tente novamente.' } };
    }

    // 2. Executa a RPC segura delete_my_account() no PostgreSQL
    const { error: rpcError } = await supabase.rpc('delete_my_account');
    if (rpcError) {
      return { error: { message: `Não foi possível excluir a conta: ${rpcError.message}` } };
    }

    // 3. Limpa tudo do dispositivo e encerra a sessao
    await storageService.clearAllUserData(user.id);
    await supabase.auth.signOut();
    setUser(null);
    return { error: null };
  }

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, deleteAccount }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);