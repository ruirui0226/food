import {useCallback, useEffect, useState} from 'react';
import {AchievementsView} from './components/growth/AchievementsView';
import {ChallengesView} from './components/growth/ChallengesView';
import {SkillsView} from './components/growth/SkillsView';
import {HomeView} from './components/home/HomeView';
import {InspirationView} from './components/inspiration/InspirationView';
import {JournalView} from './components/journal/JournalView';
import {AppShell} from './components/layout/AppShell';
import {ErrorBanner, LoadingSkeleton} from './components/layout/StateViews';
import {ToastProvider} from './components/layout/ToastContext';
import {PantryView} from './components/pantry/PantryView';
import {CreateHubView} from './components/recipe/CreateHubView';
import {SettingsView} from './components/settings/SettingsView';
import {ensureInitialized} from './db/seedData';
import type {Inspiration, MainTab, SubView} from './types/models';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [activeSubView, setActiveSubView] = useState<SubView>('main');
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [pendingRecipeId, setPendingRecipeId] = useState<string | null>(null);
  const [pendingInspiration, setPendingInspiration] = useState<Inspiration | null>(null);

  const initApp = useCallback(async () => {
    setBooting(true);
    setBootError(null);
    try {
      await ensureInitialized();
    } catch (err) {
      setBootError(err instanceof Error ? err.message : '初始化本地数据库失败。');
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    void initApp();
  }, [initApp]);

  const handleDataChanged = useCallback(() => {
    setRefreshToken((n) => n + 1);
  }, []);

  const handleOpenRecipe = useCallback((recipeId: string) => {
    setPendingRecipeId(recipeId);
    setActiveSubView('main');
    setActiveTab('create');
  }, []);

  const handleClearPendingHooks = useCallback(() => {
    setPendingRecipeId(null);
    setPendingInspiration(null);
  }, []);

  return (
    <ToastProvider>
      <AppShell
        activeTab={activeTab}
        activeSubView={activeSubView}
        onSelectTab={setActiveTab}
        onSelectSubView={setActiveSubView}
      >
        {booting ? (
          <LoadingSkeleton rows={4} />
        ) : bootError ? (
          <ErrorBanner message={bootError} onRetry={initApp} />
        ) : activeSubView === 'settings' ? (
          <SettingsView onDataChanged={handleDataChanged} />
        ) : activeSubView === 'skills' ? (
          <SkillsView refreshToken={refreshToken} onDataChanged={handleDataChanged} />
        ) : activeSubView === 'challenges' ? (
          <ChallengesView refreshToken={refreshToken} onDataChanged={handleDataChanged} />
        ) : activeSubView === 'achievements' ? (
          <AchievementsView refreshToken={refreshToken} onDataChanged={handleDataChanged} />
        ) : activeTab === 'home' ? (
          <HomeView
            refreshToken={refreshToken}
            onNavigateTab={(tab) => {
              setActiveSubView('main');
              setActiveTab(tab);
            }}
            onNavigateSubView={setActiveSubView}
            onOpenRecipe={handleOpenRecipe}
            onDataChanged={handleDataChanged}
          />
        ) : activeTab === 'inspiration' ? (
          <InspirationView
            refreshToken={refreshToken}
            onDataChanged={handleDataChanged}
            onConvertInspirationToRecipe={(insp) => {
              setPendingInspiration(insp);
              setActiveSubView('main');
              setActiveTab('create');
            }}
            onOpenLinkedRecipe={handleOpenRecipe}
          />
        ) : activeTab === 'create' ? (
          <CreateHubView
            refreshToken={refreshToken}
            initialRecipeId={pendingRecipeId}
            pendingInspirationToConvert={pendingInspiration}
            onClearPendingHooks={handleClearPendingHooks}
            onDataChanged={handleDataChanged}
          />
        ) : activeTab === 'pantry' ? (
          <PantryView
            refreshToken={refreshToken}
            onDataChanged={handleDataChanged}
            onNavigateTab={(tab) => {
              setActiveSubView('main');
              setActiveTab(tab);
            }}
            onOpenRecipe={handleOpenRecipe}
          />
        ) : (
          <JournalView
            refreshToken={refreshToken}
            onDataChanged={handleDataChanged}
            onOpenRecipe={handleOpenRecipe}
            onNavigateToCreate={() => {
              setActiveSubView('main');
              setActiveTab('create');
            }}
          />
        )}
      </AppShell>
    </ToastProvider>
  );
}
