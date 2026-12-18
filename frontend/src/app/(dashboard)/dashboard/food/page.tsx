'use client';

import React, { useState, useEffect } from 'react';
import {
  Utensils,
  Users,
  ClipboardList,
  ShoppingBag,
  Smile,
  Plus,
  Scan,
  IndianRupee,
  Heart,
  Star,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  Bell,
} from 'lucide-react';

// Types
import { MealPlan, ResidentMealPlan, MealToken } from '../../../../types/food';

// Custom Query Hooks
import FoodPricingTab from '../../../../components/food/FoodPricingTab';
import {
  useGetTodayTokens,
  useGenerateTokens,
  useTokenSummary,
  useCancelToken,
  useToggleMyAvailability,
} from '../../../../hooks/food/useTokens';
import {
  useAttendanceHistory,
  useAttendanceAnalytics,
  useSubmitAttendance,
} from '../../../../hooks/food/useAttendance';
import {
  useGroceryItems,
  useLowStockItems,
  useLogPurchase,
} from '../../../../hooks/food/useGrocery';
import {
  useFeedbackSummary,
  useSubmitFeedback,
} from '../../../../hooks/food/useFeedback';
import { useAuth } from '../../../../hooks/useAuth';

// UI Components
import MealStatsWidget from '../../../../components/food/MealStatsWidget';
import MealPlanCard from '../../../../components/food/MealPlanCard';
import TokenCard from '../../../../components/food/TokenCard';
import TokenScanModal from '../../../../components/food/TokenScanModal';
import AttendanceSummaryTable from '../../../../components/food/AttendanceSummaryTable';
import GroceryStockCard from '../../../../components/food/GroceryStockCard';
import GroceryPurchaseModal from '../../../../components/food/GroceryPurchaseModal';
import GroceryInventoryManager from '../../../../components/food/GroceryInventoryManager';
import FeedbackRatingChart from '../../../../components/food/FeedbackRatingChart';
import FoodMenuPlanner from '../../../../components/food/FoodMenuPlanner';
import LoadingSpinner from '../../../../components/ui/LoadingSpinner';
import {
  useGetMealPlan,
  useGetResidentPlans,
  useUpdateMealPlan,
  useUpdateResidentPlan,
} from '../../../../hooks/food/useMealPlan';
import { useGetFoodMenu } from '../../../../hooks/food/useFoodMenu';

export default function SmartFoodManagement() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'owner' || user?.role === 'staff';

  // Tab panels controller
  const [activeTab, setActiveTab] = useState('claims');

  // Modals visibility toggles
  const [isScanOpen, setIsScanOpen] = useState(false);
  const [scanInitialMode, setScanInitialMode] = useState<'otp' | 'pin' | 'manual'>('otp');
  const [isPurchaseOpen, setIsPurchaseOpen] = useState(false);

  // Selected restock grocery item state
  const [selectedRestockItem, setSelectedRestockItem] = useState<any>(null);

  // Selected date filter for today's tokens
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [selectedMealType, setSelectedMealType] = useState('all');

  // Resident rating state form
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackMeal, setFeedbackMeal] = useState<
    'breakfast' | 'lunch' | 'dinner'
  >('breakfast');
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);

  // Fetch base data
  const {
    data: menuList,
  } = useGetFoodMenu();
  const {
    data: mealPlan,
    isLoading: isPlanLoading,
    refetch: refetchPlan,
  } = useGetMealPlan();
  const {
    data: todayTokens,
    isLoading: isTokensLoading,
    refetch: refetchTodayTokens,
  } = useGetTodayTokens(selectedDate, selectedMealType);
  const {
    data: residentPlans,
    isLoading: isResidentsLoading,
    refetch: refetchResidents,
  } = useGetResidentPlans();
  const {
    data: groceryItems,
    isLoading: isGroceryLoading,
    refetch: refetchGrocery,
  } = useGroceryItems();
  const { data: lowStockItems } = useLowStockItems();
  const { data: feedbackSummary, refetch: refetchFeedback } =
    useFeedbackSummary();
  const {
    data: attendanceHistory,
    isLoading: isAttendanceLoading,
    refetch: refetchAttendance,
  } = useAttendanceHistory(1, 10);
  const { data: attendanceAnalytics } = useAttendanceAnalytics();

  // Mutation triggers
  const updateMealPlanMutation = useUpdateMealPlan();
  const updateResidentPlanMutation = useUpdateResidentPlan('');
  const generateTokensMutation = useGenerateTokens();
  const cancelTokenMutation = useCancelToken();
  const toggleAvailabilityMutation = useToggleMyAvailability();
  const logPurchaseMutation = useLogPurchase();
  const submitFeedbackMutation = useSubmitFeedback();
  const submitAttendanceMutation = useSubmitAttendance();

  // Reset tab based on role
  useEffect(() => {
    if (!isAdmin) {
      setActiveTab('claims');
    }
  }, [isAdmin]);

  // Request push notification permissions dynamically on mount for residents
  useEffect(() => {
    if (user && user.role === 'resident') {
      const requestFCM = async () => {
        try {
          const { requestNotificationPermission } = await import('../../../../lib/firebase');
          await requestNotificationPermission();
        } catch (err) {
          console.error("FCM: Failed to initialize/register resident push token:", err);
        }
      };
      // Brief 2-second delay to keep mount fully non-blocking
      const timer = setTimeout(requestFCM, 2000);
      return () => clearTimeout(timer);
    }
  }, [user]);

  // Listen to foreground push notifications dynamically on active pages
  useEffect(() => {
    let active = true;
    const listenFCM = async () => {
      try {
        const { onMessageListener } = await import('../../../../lib/firebase');
        while (active) {
          const payload: any = await onMessageListener();
          if (payload && active) {
            console.log("FCM: Foreground push received:", payload);
            // Push received in foreground; in-app toast is handled by the layout.
            console.log("Menu RSVP push:", payload.notification?.body);
          }
        }
      } catch (err) {
        console.error("FCM: Foreground listener error:", err);
      }
    };
    if (user && user.role === 'resident') {
      listenFCM();
    }
    return () => {
      active = false;
    };
  }, [user]);



  const formatTime = (timeStr: string) => {
    if (!timeStr) return '';
    try {
      const parts = timeStr.split(':');
      const hours = parseInt(parts[0], 10);
      const minutes = parts[1];
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const displayHours = hours % 12 || 12;
      return `${displayHours}:${minutes} ${ampm}`;
    } catch (e) {
      return timeStr;
    }
  };

  const handleToggleAvailability = async (
    mealType: string,
    available: boolean,
  ) => {
    try {
      await toggleAvailabilityMutation.mutateAsync({
        date: selectedDate,
        meal_type: mealType,
        available: available,
      });
      refetchTodayTokens();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to update availability');
    }
  };

  if (isPlanLoading || isGroceryLoading || isTokensLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-3">
        <LoadingSpinner size="lg" />
        <span className="text-xs font-bold text-textSecondary uppercase tracking-widest animate-pulse">
          Loading Trivon Food System...
        </span>
      </div>
    );
  }

  // Cost/claims aggregations for the Stats widget
  const expectedTodayCount = todayTokens ? todayTokens.length : 0;
  const claimedTodayCount = todayTokens
    ? todayTokens.filter((t) => t.status === 'claimed').length
    : 0;
  const lowStockCount = lowStockItems ? lowStockItems.length : 0;
  const averageRatingVal = feedbackSummary?.avg_ratings
    ? (feedbackSummary.avg_ratings.breakfast +
        feedbackSummary.avg_ratings.lunch +
        feedbackSummary.avg_ratings.dinner) /
      3
    : 4.2;

  // Handles updating base PG meal plans
  const handleSaveMealPlan = async (data: Partial<MealPlan>) => {
    try {
      await updateMealPlanMutation.mutateAsync(data);
      refetchPlan();
    } catch (e) {
      console.error(e);
    }
  };

  // Handles logging a grocery restock purchase
  const handleLogPurchase = async (purchaseData: any) => {
    try {
      await logPurchaseMutation.mutateAsync({
        item_id: purchaseData.item_id,
        quantity: purchaseData.quantity,
        cost_per_unit: purchaseData.cost_per_unit,
        notes: purchaseData.notes,
      });
      refetchGrocery();
    } catch (e) {
      console.error(e);
    }
  };

  // Handles generating daily coupons for the date
  const handleGenerateTodayTokens = () => {
    if (!mealPlan) return;
    const meals = ['breakfast', 'lunch', 'dinner'];
    meals.forEach((m) => {
      generateTokensMutation.mutate(
        {
          date: selectedDate,
          meal_type: m,
        },
        {
          onSuccess: () => {
            refetchTodayTokens();
          },
        },
      );
    });
  };

  // Handles resident cancelling their token
  const handleCancelResidentToken = async (tokenId: string) => {
    try {
      await cancelTokenMutation.mutateAsync(tokenId);
      refetchTodayTokens();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to cancel token');
    }
  };

  // Handles resident updating breakfast/lunch/dinner preferences
  const handleTogglePreference = async (
    plan: ResidentMealPlan,
    type: 'breakfast' | 'lunch' | 'dinner',
  ) => {
    const payload = {
      breakfast_opted:
        type === 'breakfast' ? !plan.breakfast_opted : plan.breakfast_opted,
      lunch_opted: type === 'lunch' ? !plan.lunch_opted : plan.lunch_opted,
      dinner_opted: type === 'dinner' ? !plan.dinner_opted : plan.dinner_opted,
      is_active: plan.is_active,
    };

    updateResidentPlanMutation.mutateAsync(payload, {
      onSuccess: () => {
        refetchResidents();
      },
    });
  };

  // Handles submitting resident feedback reviews
  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    submitFeedbackMutation.mutate(
      {
        date: new Date().toISOString().split('T')[0],
        meal_type: feedbackComment ? feedbackMeal : 'breakfast',
        rating: feedbackRating,
        comment: feedbackComment,
      },
      {
        onSuccess: () => {
          setFeedbackSuccess(true);
          setFeedbackComment('');
          setFeedbackRating(5);
          refetchFeedback();
          setTimeout(() => setFeedbackSuccess(false), 4000);
        },
      },
    );
  };

  return (
    <div className="space-y-6 select-none pb-8 text-left">
      {/* ── Page Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-textPrimary tracking-tight flex items-center gap-2">
            <Utensils size={22} className="text-[#4F7CFF] stroke-[2.5]" />
            Food Management
          </h1>
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
            {isAdmin
              ? 'Dietary claims tracking, grocery stock control, & automated meal rosters'
              : 'Real-time meal RSVP passes, custom preferences, & culinary feedback'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isAdmin ? (
            <>
              <button
                onClick={() => {
                  setScanInitialMode('otp');
                  setIsScanOpen(true);
                }}
                className="flex items-center gap-2 bg-[#FF5B00] hover:bg-[#E05000] text-white px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all duration-200 shadow-md hover:shadow-lg">
                <Utensils size={14} />
                Food Verification Desk
              </button>
              <button
                onClick={() => {
                  setScanInitialMode('manual');
                  setIsScanOpen(true);
                }}
                className="flex items-center gap-2 bg-white hover:bg-[#FFF5F0] border-2 border-[#FF5B00] text-[#FF5B00] px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all duration-200 shadow-sm hover:shadow">
                <Plus size={14} className="stroke-[2.5]" />
                Issue Manual Token
              </button>
            </>
          ) : (
            <span className="text-[10px] bg-[#EDFDF3] text-[#34C759] font-extrabold uppercase tracking-widest px-3 py-1.5 rounded-full border border-[#34C759]/10 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#34C759]"></span>
              Resident Active Pass
            </span>
          )}
        </div>
      </div>

      {!isAdmin && (
        <div className="flex gap-3 p-4 bg-teal-50 border border-teal-200 rounded-2xl text-teal-900">
          <p className="text-xs font-semibold leading-relaxed">
            Your meal tokens, menu and feedback are below. Menu reminder push
            notifications turn on once FCM push is connected for this property —
            until then, check this page for tomorrow&apos;s menu and cut-off times.
          </p>
        </div>
      )}

      {/* Core Stats Overview Counters */}
      {isAdmin ? (
        <MealStatsWidget
          expectedCount={expectedTodayCount}
          claimedCount={claimedTodayCount}
          lowStockCount={lowStockCount}
          avgRating={averageRatingVal}
        />
      ) : (
        // RESIDENT DASHBOARD METRICS
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 select-none">
          <div className="bg-white p-5 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex items-center justify-between gap-4 hover:shadow-md transition-shadow">
            <div className="space-y-1">
              <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
                RSVP STATUS TODAY
              </span>
              <span className="block text-2xl font-black text-primary leading-none mt-1">
                {todayTokens
                  ? todayTokens.filter(
                      (t) => t.status === 'pending' || t.status === 'claimed',
                    ).length
                  : 0}{' '}
                / 3 Servings
              </span>
              <span className="block text-[9px] text-textSecondary font-semibold">
                Sessions marked as attending
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#EEF3FF] text-primary flex items-center justify-center shrink-0 border border-primary/5">
              <Utensils size={18} className="stroke-[2]" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex items-center justify-between gap-4 hover:shadow-md transition-shadow">
            <div className="space-y-1">
              <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
                FEEDBACKS LOGGED
              </span>
              <span className="block text-2xl font-black text-[#34C759] leading-none mt-1">
                {feedbackSummary?.recent_feedback?.length || 0} Reviews
              </span>
              <span className="block text-[9px] text-textSecondary font-semibold">
                Total dining satisfaction reviews
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#EDFDF3] text-[#34C759] flex items-center justify-center shrink-0 border border-[#34C759]/5">
              <CheckCircle2 size={18} className="stroke-[2]" />
            </div>
          </div>
        </div>
      )}

      {/* Primary Tab Navigation Selectors (Sleek Glassmorphic Capsules) */}
      <div className="bg-[#F3F4F6]/80 p-1.5 rounded-[20px] border border-border/80 flex items-center gap-2 select-none overflow-x-auto scrollbar-none max-w-max">
        <button
          onClick={() => setActiveTab('claims')}
          className={`px-5 py-2.5 rounded-xl text-[10px] font-extrabold uppercase tracking-widest transition-all duration-200 outline-none flex items-center gap-2 ${
            activeTab === 'claims'
              ? 'bg-white text-textPrimary shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-border/10'
              : 'text-textSecondary hover:text-textPrimary'
          }`}>
          <Utensils
            size={13}
            className={
              activeTab === 'claims' ? 'text-primary' : 'text-textMuted'
            }
          />
          {isAdmin ? 'Claims & Schedules' : 'RSVP Dining Passes'}
        </button>

        {isAdmin && (
          <>
            <button
              onClick={() => setActiveTab('menu')}
              className={`px-5 py-2.5 rounded-xl text-[10px] font-extrabold uppercase tracking-widest transition-all duration-200 outline-none flex items-center gap-2 ${
                activeTab === 'menu'
                  ? 'bg-white text-textPrimary shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-border/10'
                  : 'text-textSecondary hover:text-textPrimary'
              }`}>
              <ClipboardList
                size={13}
                className={
                  activeTab === 'menu' ? 'text-primary' : 'text-textMuted'
                }
              />
              Menu Planner
            </button>
            <button
              onClick={() => setActiveTab('residents')}
              className={`px-5 py-2.5 rounded-xl text-[10px] font-extrabold uppercase tracking-widest transition-all duration-200 outline-none flex items-center gap-2 ${
                activeTab === 'residents'
                  ? 'bg-white text-textPrimary shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-border/10'
                  : 'text-textSecondary hover:text-textPrimary'
              }`}>
              <Users
                size={13}
                className={
                  activeTab === 'residents' ? 'text-primary' : 'text-textMuted'
                }
              />
              Resident Subscriptions
            </button>
            <button
              onClick={() => setActiveTab('inventory')}
              className={`px-5 py-2.5 rounded-xl text-[10px] font-extrabold uppercase tracking-widest transition-all duration-200 outline-none flex items-center gap-2 ${
                activeTab === 'inventory'
                  ? 'bg-white text-textPrimary shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-border/10'
                  : 'text-textSecondary hover:text-textPrimary'
              }`}>
              <ShoppingBag
                size={13}
                className={
                  activeTab === 'inventory' ? 'text-primary' : 'text-textMuted'
                }
              />
              Grocery Inventory
            </button>
            <button
              onClick={() => setActiveTab('pricing')}
              className={`px-5 py-2.5 rounded-xl text-[10px] font-extrabold uppercase tracking-widest transition-all duration-200 outline-none flex items-center gap-2 ${
                activeTab === 'pricing'
                  ? 'bg-white text-textPrimary shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-border/10'
                  : 'text-textSecondary hover:text-textPrimary'
              }`}>
              <Utensils
                size={13}
                className={
                  activeTab === 'pricing' ? 'text-primary' : 'text-textMuted'
                }
              />
              Mess Pricing
            </button>
          </>
        )}

        <button
          onClick={() => setActiveTab('feedback')}
          className={`px-5 py-2.5 rounded-xl text-[10px] font-extrabold uppercase tracking-widest transition-all duration-200 outline-none flex items-center gap-2 ${
            activeTab === 'feedback'
              ? 'bg-white text-textPrimary shadow-[0_2px_10px_rgba(0,0,0,0.06)] border border-border/10'
              : 'text-textSecondary hover:text-textPrimary'
          }`}>
          <Smile
            size={13}
            className={
              activeTab === 'feedback' ? 'text-primary' : 'text-textMuted'
            }
          />
          Food Satisfaction
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: CLAIMS & SCHEDULES PANEL */}
      {/* ========================================================================= */}

      {activeTab === 'menu' && isAdmin && <FoodMenuPlanner />}

      {activeTab === 'pricing' && isAdmin && <FoodPricingTab />}

      {activeTab === 'claims' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Filter Tools bar */}
            <div className="bg-white p-4 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Calendar size={14} className="text-textMuted" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="font-bold text-xs bg-[#F8F9FC] border border-border/80 rounded-lg py-1.5 px-3 outline-none text-textPrimary cursor-pointer focus:border-primary"
                />
              </div>

              {isAdmin && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={handleGenerateTodayTokens}
                    disabled={generateTokensMutation.isPending}
                    className="py-1.5 px-4 bg-[#EEF3FF] hover:bg-primary hover:text-white text-primary rounded-full transition-all outline-none text-[10px] font-bold uppercase tracking-wider border border-primary/10">
                    {generateTokensMutation.isPending
                      ? 'Generating...'
                      : 'Generate Roster PINs'}
                  </button>
                </div>
              )}
            </div>

            {/* List of active tokens or RSVP cards */}
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-1">
                <h3 className="text-xs font-extrabold text-textPrimary uppercase tracking-widest flex items-center gap-2">
                  <span className="w-1.5 h-3 bg-primary rounded-full"></span>
                  {isAdmin
                    ? 'Verification Roster Lists'
                    : 'Daily Meal RSVP & passes'}
                </h3>
                <span className="text-[10px] bg-[#EEF3FF] text-primary font-bold uppercase tracking-wider px-3 py-1 rounded-full border border-primary/5">
                  {isAdmin
                    ? `${todayTokens ? todayTokens.length : 0} Allocated`
                    : 'Live Ticket Board'}
                </span>
              </div>

              {isAdmin ? (
                // ADMIN VIEW: List of active tokens
                todayTokens && todayTokens.length === 0 ? (
                  <div className="bg-white py-14 px-6 rounded-card border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.02)] text-center max-w-xl mx-auto">
                    <Utensils
                      size={36}
                      className="text-textMuted mx-auto stroke-[1.5]"
                    />
                    <h4 className="font-extrabold text-textSecondary uppercase tracking-widest text-xs mt-3">
                      No Active Tokens Generated
                    </h4>
                    <p className="text-[10px] text-textMuted mt-1.5 max-w-sm mx-auto leading-relaxed">
                      Generate the roster PINs for today to allocate dining
                      spots for opted-in residents.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {todayTokens?.map((token) => (
                      <TokenCard
                        key={token.id}
                        token={token}
                        role={user?.role}
                        onCancel={handleCancelResidentToken}
                        isCancelling={cancelTokenMutation.isPending}
                      />
                    ))}
                  </div>
                )
              ) : (
                // RESIDENT RSVP & MEAL PASSES VIEW (Highly Professional, Ultra-Premium UI)
                <div className="grid grid-cols-1 gap-6">
                  {[
                    {
                      type: 'breakfast' as const,
                      name: 'Breakfast Plan',
                      icon: '🌅',
                      timing: mealPlan
                        ? formatTime(mealPlan.breakfast_time)
                        : '08:00 AM - 10:00 AM',
                      colorClass: 'from-[#FFB085] to-[#FF8C42]',
                      bgLight: 'bg-[#FFF8F5]',
                      textAccent: 'text-[#FF8C42]',
                      badgeBg:
                        'bg-[#FFF1EE] text-[#FF8C42] border-[#FF8C42]/10',
                      glowColor:
                        'hover:shadow-[0_8px_30px_rgba(255,140,66,0.12)]',
                    },
                    {
                      type: 'lunch' as const,
                      name: 'Lunch Plan',
                      icon: '☀️',
                      timing: mealPlan
                        ? formatTime(mealPlan.lunch_time)
                        : '01:00 PM - 03:00 PM',
                      colorClass: 'from-[#8BE78B] to-[#34C759]',
                      bgLight: 'bg-[#F4FDF7]',
                      textAccent: 'text-[#34C759]',
                      badgeBg:
                        'bg-[#EDFDF3] text-[#34C759] border-[#34C759]/10',
                      glowColor:
                        'hover:shadow-[0_8px_30px_rgba(52,199,89,0.12)]',
                    },
                    {
                      type: 'dinner' as const,
                      name: 'Dinner Plan',
                      icon: '🌙',
                      timing: mealPlan
                        ? formatTime(mealPlan.dinner_time)
                        : '08:00 PM - 10:00 PM',
                      colorClass: 'from-[#8FA4FF] to-[#4F7CFF]',
                      bgLight: 'bg-[#F5F8FF]',
                      textAccent: 'text-[#4F7CFF]',
                      badgeBg:
                        'bg-[#EEF3FF] text-[#4F7CFF] border-[#4F7CFF]/10',
                      glowColor:
                        'hover:shadow-[0_8px_30px_rgba(79,124,255,0.12)]',
                    },
                  ].map((meal) => {
                    const token = todayTokens?.find(
                      (t) => t.meal_type === meal.type,
                    );
                    const isGoing =
                      token &&
                      (token.status === 'pending' ||
                        token.status === 'claimed');
                    const isClaimed = token && token.status === 'claimed';

                    return (
                      <div
                        key={meal.type}
                        className={`bg-white rounded-[24px] border border-border/80 p-6 flex flex-col md:flex-row items-stretch justify-between gap-6 transition-all duration-300 ${meal.glowColor} relative overflow-hidden`}>
                        {/* Left Side: Meal visual + RSVP Toggles */}
                        <div className="flex flex-col justify-between min-w-[240px] space-y-4">
                          <div className="flex items-start gap-4">
                            <div
                              className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl bg-gradient-to-br ${meal.colorClass} text-white shadow-md`}>
                              {meal.icon}
                            </div>
                            <div>
                              <h4 className="font-extrabold text-textPrimary text-sm tracking-wide">
                                {meal.name}
                              </h4>
                              <span className="text-[10px] text-textMuted font-bold uppercase tracking-wider block mt-0.5">
                                Timing: {meal.timing}
                              </span>
                            </div>
                          </div>

                          {/* RSVP Control segment */}
                          <div className="space-y-2">
                            <span className="block text-[9px] text-textMuted font-extrabold uppercase tracking-widest">
                              RSVP Status
                            </span>
                            <div className="inline-flex p-1 bg-[#F3F4F6] rounded-xl border border-border/50">
                              <button
                                onClick={() =>
                                  handleToggleAvailability(meal.type, true)
                                }
                                disabled={toggleAvailabilityMutation.isPending}
                                className={`px-4 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all duration-200 ${
                                  isGoing
                                    ? 'bg-white text-textPrimary shadow-[0_2px_8px_rgba(0,0,0,0.08)] border border-border/10'
                                    : 'text-textSecondary hover:text-textPrimary'
                                }`}>
                                {toggleAvailabilityMutation.isPending &&
                                toggleAvailabilityMutation.variables
                                  ?.meal_type === meal.type &&
                                toggleAvailabilityMutation.variables
                                  ?.available === true
                                  ? 'Marking...'
                                  : 'Going'}
                              </button>
                              <button
                                onClick={() =>
                                  handleToggleAvailability(meal.type, false)
                                }
                                disabled={
                                  toggleAvailabilityMutation.isPending ||
                                  isClaimed
                                }
                                className={`px-4 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all duration-200 ${
                                  !isGoing
                                    ? 'bg-white text-[#FF3B30] shadow-[0_2px_8px_rgba(0,0,0,0.08)] border border-border/10'
                                    : 'text-textSecondary hover:text-textPrimary disabled:opacity-50'
                                }`}
                                title={
                                  isClaimed
                                    ? 'Already claimed meal cannot be cancelled'
                                    : ''
                                }>
                                {toggleAvailabilityMutation.isPending &&
                                toggleAvailabilityMutation.variables
                                  ?.meal_type === meal.type &&
                                toggleAvailabilityMutation.variables
                                  ?.available === false
                                  ? 'Cancelling...'
                                  : 'Not Dining'}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Right Side: Dynamic digital ticket pass or Dining off state */}
                        <div className="flex-1 min-h-[120px] flex items-center justify-center">
                          {isGoing && token ? (
                            // Digital pass ticket view
                            <div
                              className={`w-full max-w-sm rounded-2xl border border-dashed border-border p-4 flex flex-col justify-between relative overflow-hidden select-none ${meal.bgLight}`}>
                              {/* Ticket header */}
                              <div className="flex items-center justify-between border-b border-dashed border-border pb-2.5 mb-2.5">
                                <div>
                                  <span className="block text-[8px] text-textMuted font-extrabold uppercase tracking-widest">
                                    Meal Verification Pass
                                  </span>
                                  <span className="block text-[9px] text-textPrimary font-black uppercase tracking-wider">
                                    {selectedDate} • {meal.type}
                                  </span>
                                </div>
                                <span
                                  className={`text-[8px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full border ${meal.badgeBg} ${
                                    isClaimed ? '' : 'animate-pulse'
                                  }`}>
                                  {isClaimed
                                    ? '✓ CLAIMED'
                                    : '● READY'}
                                </span>
                              </div>

                              {/* OTP block — permanent resident code */}
                              <div className="flex items-center justify-between gap-3 mb-2">
                                <div>
                                  <span className="block text-[8px] text-textMuted font-bold uppercase tracking-wider leading-none mb-1">
                                    Your Meal OTP
                                  </span>
                                  <span className={`block text-3xl font-black tracking-[6px] font-mono leading-none ${meal.textAccent}`}>
                                    {(user as any)?.meal_otp ||
                                      token.token_code
                                    }
                                  </span>
                                  <span className="block text-[7px] text-textMuted font-semibold mt-1">
                                    Say this 4-digit code at the dining counter
                                  </span>
                                </div>
                                <div className="h-10 flex gap-[2px] items-center opacity-20 select-none shrink-0">
                                  <span className="w-1.5 h-full bg-textPrimary rounded-full"></span>
                                  <span className="w-[2px] h-full bg-textPrimary rounded-full"></span>
                                  <span className="w-1 h-full bg-textPrimary rounded-full"></span>
                                  <span className="w-[3px] h-full bg-textPrimary rounded-full"></span>
                                  <span className="w-[1px] h-full bg-textPrimary rounded-full"></span>
                                  <span className="w-2 h-full bg-textPrimary rounded-full"></span>
                                </div>
                              </div>

                              {/* Token PIN */}
                              <div className="flex items-center justify-between border-t border-dashed border-border pt-2">
                                <div>
                                  <span className="block text-[8px] text-textMuted font-bold uppercase tracking-wider leading-none mb-0.5">
                                    Token PIN
                                  </span>
                                  <span className={`block text-lg font-black tracking-[4px] font-mono leading-none ${meal.textAccent} opacity-70`}>
                                    {token.token_code}
                                  </span>
                                </div>
                                {isClaimed && token.claimed_at && (
                                  <span className="text-[8px] text-[#34C759] font-bold">
                                    Claimed at{' '}
                                    {new Date(token.claimed_at).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            // Muted "Dining off" view
                            <div className="w-full max-w-sm rounded-2xl bg-gray-50 border border-gray-100 p-5 text-center flex flex-col items-center justify-center">
                              <span className="text-2xl mb-1 filter grayscale opacity-45">
                                🍽️
                              </span>
                              <h5 className="font-extrabold text-gray-500 uppercase tracking-widest text-[9px]">
                                Not Attending Today
                              </h5>
                              <p className="text-[9px] text-gray-400 mt-1 max-w-xs leading-normal">
                                You are marked as not dining for this session.
                                Want to change this? Click &quot;Going&quot; to
                                instantly generate a meal pass.
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Attendance logs for admin users */}
            {isAdmin && (
              <AttendanceSummaryTable
                attendance={attendanceHistory?.attendance || []}
                isLoading={isAttendanceLoading}
                totalItems={attendanceHistory?.total || 0}
                page={attendanceHistory?.page || 1}
                totalPages={attendanceHistory?.pages || 1}
              />
            )}

            {/* Weekly Food Timetable for residents */}
            {!isAdmin && (
              <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] space-y-4">
                <div>
                  <h4 className="text-xs font-bold text-textPrimary uppercase tracking-wider flex items-center gap-2">
                    <span className="w-1.5 h-3 bg-primary rounded-full"></span>
                    Weekly Food Timetable
                  </h4>
                  <p className="text-[9px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                    Standard weekly menu planner
                  </p>
                </div>
                <div className="overflow-x-auto rounded-xl border border-border/60">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border/60 text-[9px] font-extrabold uppercase tracking-widest text-textSecondary bg-[#F8F9FC]">
                        <th className="py-3 px-4">Day</th>
                        <th className="py-3 px-4">Breakfast</th>
                        <th className="py-3 px-4">Lunch</th>
                        <th className="py-3 px-4">Dinner</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40 text-xs font-semibold text-[#1A1C20]">
                      {[
                        { label: "Monday", index: 0 },
                        { label: "Tuesday", index: 1 },
                        { label: "Wednesday", index: 2 },
                        { label: "Thursday", index: 3 },
                        { label: "Friday", index: 4 },
                        { label: "Saturday", index: 5 },
                        { label: "Sunday", index: 6 },
                      ].map((d) => {
                        const dayMenu = menuList?.find((m) => m.day_of_week === d.index);
                        const isToday = (new Date().getDay() + 6) % 7 === d.index;
                        return (
                          <tr key={d.index} className={`hover:bg-[#F8F9FC]/40 transition-colors ${isToday ? "bg-primary/5 hover:bg-primary/10 font-bold" : ""}`}>
                            <td className="py-3 px-4 font-bold text-textPrimary flex items-center gap-2">
                              {d.label}
                              {isToday && (
                                <span className="text-[8px] bg-primary text-white font-extrabold uppercase tracking-widest px-1.5 py-0.5 rounded-md">
                                  Today
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-textSecondary max-w-[180px] break-words whitespace-pre-wrap">{dayMenu?.breakfast_items || "Not Set"}</td>
                            <td className="py-3 px-4 text-textSecondary max-w-[180px] break-words whitespace-pre-wrap">{dayMenu?.lunch_items || "Not Set"}</td>
                            <td className="py-3 px-4 text-textSecondary max-w-[180px] break-words whitespace-pre-wrap">{dayMenu?.dinner_items || "Not Set"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar Plan schedule */}
          <div className="space-y-6">
            {!isAdmin && (
              (() => {
                const currentDay = (new Date().getDay() + 6) % 7;
                const todayMenu = menuList?.find((m) => m.day_of_week === currentDay);
                return todayMenu ? (
                  <div className="bg-white p-5 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] space-y-4">
                    <div>
                      <h4 className="text-xs font-bold text-textPrimary uppercase tracking-wider flex items-center gap-1.5">
                        🍳 Today's Menu
                      </h4>
                      <p className="text-[9px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                        What we are serving today
                      </p>
                    </div>
                    <div className="space-y-3">
                      <div className="p-3 bg-[#FFF8F5] rounded-xl border border-[#FF8C42]/10">
                        <span className="text-[8px] text-[#FF8C42] font-extrabold uppercase tracking-widest">Breakfast</span>
                        <p className="text-xs font-bold text-textPrimary mt-0.5">{todayMenu.breakfast_items || "Not Scheduled"}</p>
                      </div>
                      <div className="p-3 bg-[#F4FDF7] rounded-xl border border-[#34C759]/10">
                        <span className="text-[8px] text-[#34C759] font-extrabold uppercase tracking-widest">Lunch</span>
                        <p className="text-xs font-bold text-textPrimary mt-0.5">{todayMenu.lunch_items || "Not Scheduled"}</p>
                      </div>
                      <div className="p-3 bg-[#F5F8FF] rounded-xl border border-[#4F7CFF]/10">
                        <span className="text-[8px] text-[#4F7CFF] font-extrabold uppercase tracking-widest">Dinner</span>
                        <p className="text-xs font-bold text-textPrimary mt-0.5">{todayMenu.dinner_items || "Not Scheduled"}</p>
                      </div>
                    </div>
                  </div>
                ) : null;
              })()
            )}

            {mealPlan && (
              <MealPlanCard
                mealPlan={mealPlan}
                onSave={handleSaveMealPlan}
                isSaving={updateMealPlanMutation.isPending}
                isAdmin={isAdmin}
              />
            )}

            {/* cancellation guidelines */}
            <div className="bg-white p-5 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] space-y-3">
              <span className="block text-[10px] text-textSecondary font-bold uppercase tracking-widest">
                Verification Guidelines
              </span>
              <ul className="text-[10px] text-textMuted font-medium space-y-2.5 list-disc pl-4 leading-relaxed">
                <li>
                  Residents must display their secure 6-character monospace
                  verification PIN to the dining staff before claiming plates.
                </li>
                <li className="font-bold text-accent">
                  Cancellation window policy: Residents can only cancel tokens
                  up to 2 hours before the scheduled daily meal time.
                </li>
                <li>
                  Claiming plate closes when daily dining session window
                  expires. Stale tokens are flagged as missed automatically.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: RESIDENT SUBSCRIPTIONS Roster PANEL */}
      {/* ========================================================================= */}
      {activeTab === 'residents' && isAdmin && (
        <div className="bg-white rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] overflow-hidden">
          <div className="p-5 border-b border-border/60 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
                Resident Food Subscriptions
              </h3>
              <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                Toggle opting preferences and active status per resident
              </p>
            </div>
            <Users size={16} className="text-textMuted" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/60 text-[10px] font-extrabold uppercase tracking-widest text-textSecondary bg-[#F8F9FC]">
                  <th className="py-3.5 px-5">Resident Name</th>
                  <th className="py-3.5 px-5">Room</th>
                  <th className="py-3.5 px-5 text-center">Breakfast Opt</th>
                  <th className="py-3.5 px-5 text-center">Lunch Opt</th>
                  <th className="py-3.5 px-5 text-center">Dinner Opt</th>
                  <th className="py-3.5 px-5 text-center">Roster Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border/40 text-xs font-semibold text-textPrimary">
                {isResidentsLoading ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="py-4 px-5">
                        <div className="h-3 w-28 bg-gray-100 rounded-full" />
                      </td>
                      <td className="py-4 px-5">
                        <div className="h-3 w-12 bg-gray-100 rounded-full" />
                      </td>
                      <td className="py-4 px-5 text-center">
                        <div className="h-3 w-8 bg-gray-100 rounded-full mx-auto" />
                      </td>
                      <td className="py-4 px-5 text-center">
                        <div className="h-3 w-8 bg-gray-100 rounded-full mx-auto" />
                      </td>
                      <td className="py-4 px-5 text-center">
                        <div className="h-3 w-8 bg-gray-100 rounded-full mx-auto" />
                      </td>
                      <td className="py-4 px-5 text-center">
                        <div className="h-3 w-16 bg-gray-100 rounded-full mx-auto" />
                      </td>
                    </tr>
                  ))
                ) : residentPlans?.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 px-5 text-center">
                      <Users
                        size={32}
                        className="text-textMuted mx-auto stroke-[1.5]"
                      />
                      <span className="block text-xs font-bold text-textSecondary uppercase tracking-wider mt-2.5">
                        No PG Residents Found
                      </span>
                    </td>
                  </tr>
                ) : (
                  residentPlans?.map((plan) => (
                    <tr
                      key={plan.id}
                      className="hover:bg-[#F8F9FC]/40 transition-colors">
                      <td className="py-3.5 px-5 font-bold text-textPrimary">
                        {plan.resident_name}
                      </td>
                      <td className="py-3.5 px-5 text-textSecondary font-bold">
                        {plan.room_number}
                      </td>

                      <td className="py-3.5 px-5 text-center">
                        <button
                          onClick={() =>
                            handleTogglePreference(plan, 'breakfast')
                          }
                          className={`w-6 h-6 rounded-full border transition-all text-xs font-extrabold flex items-center justify-center mx-auto ${plan.breakfast_opted ? 'bg-[#EEF3FF] text-primary border-primary/20 hover:bg-primary hover:text-white' : 'border-border text-textMuted hover:bg-[#EEF3FF] hover:text-primary'}`}>
                          B
                        </button>
                      </td>

                      <td className="py-3.5 px-5 text-center">
                        <button
                          onClick={() => handleTogglePreference(plan, 'lunch')}
                          className={`w-6 h-6 rounded-full border transition-all text-xs font-extrabold flex items-center justify-center mx-auto ${plan.lunch_opted ? 'bg-[#EEF3FF] text-primary border-primary/20 hover:bg-primary hover:text-white' : 'border-border text-textMuted hover:bg-[#EEF3FF] hover:text-primary'}`}>
                          L
                        </button>
                      </td>

                      <td className="py-3.5 px-5 text-center">
                        <button
                          onClick={() => handleTogglePreference(plan, 'dinner')}
                          className={`w-6 h-6 rounded-full border transition-all text-xs font-extrabold flex items-center justify-center mx-auto ${plan.dinner_opted ? 'bg-[#EEF3FF] text-primary border-primary/20 hover:bg-primary hover:text-white' : 'border-border text-textMuted hover:bg-[#EEF3FF] hover:text-primary'}`}>
                          D
                        </button>
                      </td>

                      <td className="py-3.5 px-5 text-center">
                        <span
                          className={`inline-block text-[9px] font-extrabold uppercase tracking-widest py-0.5 px-2 rounded-full ${plan.is_active ? 'bg-[#EDFDF3] text-[#34C759]' : 'bg-gray-100 text-gray-400'}`}>
                          {plan.is_active ? 'Opted In' : 'Paused'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: PANTRY & INVENTORY */}
      {/* ========================================================================= */}
      {activeTab === 'inventory' && isAdmin && (
        <div className="animate-scaleUp">
          <GroceryInventoryManager />
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: FOOD SATISFACTION PANEL */}
      {/* ========================================================================= */}
      {activeTab === 'feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-scaleUp">
          {/* Left Columns chart ratings */}
          <div className="lg:col-span-2 space-y-6">
            {feedbackSummary && (
              <FeedbackRatingChart ratings={feedbackSummary.avg_ratings} />
            )}

            {/* Recent ratings and review comments cards list */}
            <div className="bg-white p-6 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] space-y-4">
              <div>
                <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
                  Resident Review logs
                </h4>
                <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                  Recent dining comments and ratings
                </p>
              </div>

              <div className="space-y-3.5 max-h-[400px] overflow-y-auto pr-1">
                {feedbackSummary?.recent_feedback.length === 0 ? (
                  <div className="text-center py-6 text-textMuted text-[10px] font-bold uppercase tracking-wider">
                    No feedback comments collected yet.
                  </div>
                ) : (
                  feedbackSummary?.recent_feedback.map((f) => (
                    <div
                      key={f.id}
                      className="p-3.5 rounded-xl bg-[#F8F9FC]/60 border border-border/40 space-y-2 hover:bg-[#F8F9FC] transition-colors">
                      <div className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase">
                        <span className="text-textPrimary">
                          {f.resident_name}
                        </span>
                        <span className="text-textMuted">
                          {f.meal_type} •{' '}
                          {new Date(f.date).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[#FFB800]">
                        {Array.from({ length: f.rating }).map((_, i) => (
                          <Star key={i} size={10} className="fill-current" />
                        ))}
                      </div>
                      {f.comment && (
                        <p className="text-xs font-semibold text-textSecondary leading-relaxed">
                          {f.comment}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Columns rating submits for residents */}
          <div className="space-y-6">
            {!isAdmin && (
              <div className="bg-white p-6 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] space-y-5 select-none">
                <div>
                  <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider flex items-center gap-1.5">
                    <Heart
                      size={14}
                      className="text-[#FF3B30] fill-[#FF3B30]/10"
                    />
                    Submit Food Feedback
                  </h4>
                  <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                    Help us improve PG food recipes
                  </p>
                </div>

                {feedbackSuccess ? (
                  <div className="p-4 bg-[#EDFDF3] border border-[#34C759]/15 text-[#34C759] rounded-xl text-center font-bold text-xs uppercase tracking-wider animate-scaleUp">
                    <CheckCircle2
                      size={24}
                      className="mx-auto mb-2 text-[#34C759]"
                    />
                    Feedback submitted successfully!
                  </div>
                ) : (
                  <form onSubmit={handleSubmitFeedback} className="space-y-4">
                    {/* Meal selector */}
                    <div className="space-y-1">
                      <label className="block text-[9px] font-extrabold text-textSecondary uppercase tracking-widest">
                        Choose Meal
                      </label>
                      <select
                        value={feedbackMeal}
                        onChange={(e: any) => setFeedbackMeal(e.target.value)}
                        className="w-full bg-[#F8F9FC] font-bold text-xs py-2 px-3 rounded-lg border border-border/80 text-textPrimary outline-none focus:border-primary appearance-none cursor-pointer">
                        <option value="breakfast">Breakfast</option>
                        <option value="lunch">Lunch</option>
                        <option value="dinner">Dinner</option>
                      </select>
                    </div>

                    {/* Stars Selector */}
                    <div className="space-y-1.5">
                      <label className="block text-[9px] font-extrabold text-textSecondary uppercase tracking-widest">
                        Quality Score
                      </label>
                      <div className="flex items-center gap-2 text-[#FFB800]">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <button
                            type="button"
                            key={i}
                            onClick={() => setFeedbackRating(i + 1)}
                            className="outline-none">
                            <Star
                              size={20}
                              className={`stroke-[1.5] transition-all ${i < feedbackRating ? 'fill-[#FFB800] text-[#FFB800] scale-110' : 'text-gray-300'}`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Feedback Comments */}
                    <div className="space-y-1">
                      <label className="block text-[9px] font-extrabold text-textSecondary uppercase tracking-widest">
                        Comment Review
                      </label>
                      <textarea
                        rows={3}
                        value={feedbackComment}
                        onChange={(e) => setFeedbackComment(e.target.value)}
                        placeholder="Share taste, service delivery, or recipe requests..."
                        className="w-full bg-[#F8F9FC] font-bold text-xs py-2 px-3 rounded-lg border border-border/80 text-textPrimary outline-none focus:border-primary placeholder:font-medium placeholder:text-textMuted/60 resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-primary hover:bg-primary/95 text-white font-extrabold text-xs uppercase tracking-widest rounded-full transition-all outline-none">
                      Submit Rating
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Meal expected charts analytics for staff */}
            {isAdmin && attendanceAnalytics && (
              <div className="bg-white p-6 rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] space-y-4">
                <div>
                  <h4 className="text-xs font-bold text-textPrimary uppercase tracking-wider">
                    Claim fulfillment Leaderboards
                  </h4>
                  <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                    Highest dining fulfillment rate%
                  </p>
                </div>

                <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
                  {attendanceAnalytics.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-4 border-b border-border/45 pb-2.5 last:border-0 last:pb-0">
                      <div>
                        <span className="block text-xs font-bold text-textPrimary">
                          {item.resident_name}
                        </span>
                        <span className="block text-[9px] text-textMuted font-bold uppercase">
                          Claimed: {item.total_claimed} / {item.total_allocated}
                        </span>
                      </div>

                      <span className="text-xs font-black text-primary bg-[#EEF3FF] py-0.5 px-2 rounded-full shrink-0">
                        {item.claim_rate}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* FLOATING OVERLAY SCAN / RESTOCK MODALS */}
      {/* ========================================================================= */}
      {isAdmin && (
        <>
          <TokenScanModal
            isOpen={isScanOpen}
            onClose={() => setIsScanOpen(false)}
            onSuccessClaim={refetchTodayTokens}
            initialMode={scanInitialMode}
          />

          <GroceryPurchaseModal
            isOpen={isPurchaseOpen}
            onClose={() => {
              setIsPurchaseOpen(false);
              setSelectedRestockItem(null);
            }}
            items={groceryItems || []}
            onSave={handleLogPurchase}
          />
        </>
      )}
    </div>
  );
}
