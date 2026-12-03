import React, { createContext, useCallback, useContext, useState } from 'react';

const IntroContext = createContext({});

export function IntroProvider({ children }) {
  const [introFinished, setIntroFinished] = useState(false);
  const [introKey, setIntroKey] = useState(0);

  // Permite repetir a abertura de 3s (ex: ao limpar cache e reiniciar o app)
  const replayIntro = useCallback(() => {
    setIntroFinished(false);
    setIntroKey((prev) => prev + 1);
  }, []);

  const finishIntro = useCallback(() => {
    setIntroFinished(true);
  }, []);

  return (
    <IntroContext.Provider value={{ introFinished, introKey, finishIntro, replayIntro }}>
      {children}
    </IntroContext.Provider>
  );
}

export const useIntro = () => useContext(IntroContext);