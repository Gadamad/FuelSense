import { useState, useRef, FormEvent } from "react";
import { useMutation, useQuery, useAction } from "convex/react";
import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { jsPDF } from "jspdf";

export default function App() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50">
      <header className="bg-white/80 backdrop-blur-sm border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold text-gray-800">🍃 FuelSense</h1>
          <p className="text-gray-600 mt-1">Mindful nutrition, one meal at a time</p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-12">
        <UploadSection />
        <TodaysMeals />
      </main>
    </div>
  );
}

function UploadSection() {
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [comment, setComment] = useState("");
  const [trainingContext, setTrainingContext] = useState<"none" | "before" | "after">("none");
  const [hoursFromTraining, setHoursFromTraining] = useState<string>("2");
  const [customHours, setCustomHours] = useState<string>("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [dragActive, setDragActive] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);

  const generateUploadUrl = useMutation(api.meals.generateUploadUrl);
  const analyzeMeal = useAction(api.meals.analyzeMeal);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith("image/")) {
        setSelectedImage(file);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedImage(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedImage) return;

    setIsAnalyzing(true);
    setResult(null);

    try {
      const postUrl = await generateUploadUrl();
      const uploadResult = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": selectedImage.type },
        body: selectedImage,
      });

      const { storageId } = await uploadResult.json();

      const finalHours = hoursFromTraining === "custom" ? parseFloat(customHours) || 0 : parseFloat(hoursFromTraining);

      const analysis = await analyzeMeal({
        storageId: storageId as Id<"_storage">,
        comment: comment || undefined,
        trainingContext: trainingContext !== "none" ? trainingContext : undefined,
        hoursFromTraining: trainingContext !== "none" ? finalHours : undefined,
      });

      setResult(analysis);
      setSelectedImage(null);
      setComment("");
      setTrainingContext("none");
      setHoursFromTraining("2");
      setCustomHours("");
      if (imageInput.current) {
        imageInput.current.value = "";
      }
    } catch (error) {
      console.error("Error analyzing meal:", error);
      alert("Something went wrong. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <section className="bg-white rounded-3xl shadow-lg p-8 space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-gray-800 mb-2">
          Log Your Meal
        </h2>
        <p className="text-gray-600">
          Upload a photo and get mindful nutrition insights
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div
          className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all ${
            dragActive
              ? "border-green-500 bg-green-50"
              : "border-gray-300 hover:border-gray-400"
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <input
            ref={imageInput}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            id="file-upload"
          />
          <label
            htmlFor="file-upload"
            className="cursor-pointer flex flex-col items-center space-y-4"
          >
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
              <span className="text-4xl">📸</span>
            </div>
            <div>
              <p className="text-lg font-medium text-gray-700">
                {selectedImage ? selectedImage.name : "Drop your meal photo here"}
              </p>
              <p className="text-sm text-gray-500 mt-1">
                or click to browse
              </p>
            </div>
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Add context (optional)
          </label>
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder='e.g., "chicken and rice" or "smoothie bowl"'
            className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-200 outline-none transition-all"
          />
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl p-5 space-y-4">
          <label className="block text-sm font-semibold text-gray-800">
            🏋️ Training Context
          </label>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setTrainingContext("none")}
              className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all ${
                trainingContext === "none"
                  ? "bg-gray-700 text-white shadow-lg"
                  : "bg-white text-gray-600 hover:bg-gray-100"
              }`}
            >
              No Training
            </button>
            <button
              type="button"
              onClick={() => setTrainingContext("before")}
              className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all ${
                trainingContext === "before"
                  ? "bg-blue-600 text-white shadow-lg"
                  : "bg-white text-gray-600 hover:bg-gray-100"
              }`}
            >
              Before Training
            </button>
            <button
              type="button"
              onClick={() => setTrainingContext("after")}
              className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all ${
                trainingContext === "after"
                  ? "bg-green-600 text-white shadow-lg"
                  : "bg-white text-gray-600 hover:bg-gray-100"
              }`}
            >
              After Training
            </button>
          </div>

          {trainingContext !== "none" && (
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Hours {trainingContext === "before" ? "before" : "after"} training
              </label>
              <div className="flex gap-2">
                {["1", "2", "3", "4"].map((hour) => (
                  <button
                    key={hour}
                    type="button"
                    onClick={() => setHoursFromTraining(hour)}
                    className={`flex-1 py-2 px-3 rounded-lg font-medium transition-all ${
                      hoursFromTraining === hour
                        ? "bg-purple-600 text-white shadow-md"
                        : "bg-white text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    {hour}h
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setHoursFromTraining("custom")}
                  className={`flex-1 py-2 px-3 rounded-lg font-medium transition-all ${
                    hoursFromTraining === "custom"
                      ? "bg-purple-600 text-white shadow-md"
                      : "bg-white text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  Custom
                </button>
              </div>

              {hoursFromTraining === "custom" && (
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="24"
                  value={customHours}
                  onChange={(e) => setCustomHours(e.target.value)}
                  placeholder="Enter hours (e.g., 0.5, 5)"
                  className="w-full mt-3 px-4 py-2 rounded-lg border border-gray-300 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 outline-none transition-all"
                />
              )}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={!selectedImage || isAnalyzing}
          className="w-full py-4 bg-gradient-to-r from-green-500 to-blue-500 text-white font-semibold rounded-xl hover:from-green-600 hover:to-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl"
        >
          {isAnalyzing ? "Analyzing your meal..." : "Analyze Meal"}
        </button>
      </form>

      {result && (
        <div className="mt-8 space-y-6">
          {/* Food Name Display */}
          {result.foodName && (
            <div className="text-center">
              <h3 className="text-2xl font-bold text-gray-800">{result.foodName}</h3>
              <p className="text-sm text-gray-500 mt-1">AI-generated meal name</p>
            </div>
          )}

          {/* Nutrition Insight Section */}
          <div className="p-6 bg-gradient-to-br from-green-50 to-blue-50 rounded-2xl space-y-4">
            <h3 className="text-xl font-semibold text-gray-800">
              ✨ Your Nutrition Insight
            </h3>
            <p className="text-gray-700 leading-relaxed">{result.aiInsight}</p>
          </div>

          {/* Fitness Timing Insight Section (conditional) */}
          {result.fitnessTimingInsight && (
            <div className="p-6 bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl space-y-4 border-2 border-blue-200">
              <h3 className="text-xl font-semibold text-gray-800">
                🏋️ Your Fitness Timing Insight
              </h3>
              <p className="text-gray-700 leading-relaxed">{result.fitnessTimingInsight}</p>
            </div>
          )}

          {/* Health Meter */}
          <div className="p-5 bg-white rounded-2xl shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-lg font-semibold text-gray-800">Health Score</h4>
              <span className="text-3xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent">
                {Math.round(result.healthScore / 10)}/10
              </span>
            </div>

            <div className="relative h-4 bg-gray-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-1000 ease-out ${
                  result.healthScore >= 80
                    ? "bg-gradient-to-r from-green-400 to-green-600"
                    : result.healthScore >= 60
                    ? "bg-gradient-to-r from-yellow-400 to-yellow-600"
                    : result.healthScore >= 40
                    ? "bg-gradient-to-r from-orange-400 to-orange-600"
                    : "bg-gradient-to-r from-red-400 to-red-600"
                }`}
                style={{ width: `${result.healthScore}%` }}
              >
                <div className="h-full w-full animate-pulse opacity-50 bg-white"></div>
              </div>
            </div>

            <div className="flex justify-between mt-2 text-xs text-gray-500">
              <span>1</span>
              <span className="font-medium">
                {result.healthScore >= 80
                  ? "🌟 Excellent"
                  : result.healthScore >= 60
                  ? "👍 Good"
                  : result.healthScore >= 40
                  ? "⚠️ Fair"
                  : "⚡ Needs Balance"}
              </span>
              <span>10</span>
            </div>
          </div>

          {/* Fitness Score (conditional) */}
          {result.fitnessScore !== undefined && (
            <div className="p-5 bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl shadow-sm border-2 border-purple-200">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-lg font-semibold text-gray-800">Fitness Timing Score</h4>
                <span className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                  {Math.round(result.fitnessScore / 10)}/10
                </span>
              </div>

              <div className="relative h-4 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-1000 ease-out ${
                    result.fitnessScore >= 80
                      ? "bg-gradient-to-r from-purple-400 to-purple-600"
                      : result.fitnessScore >= 60
                      ? "bg-gradient-to-r from-blue-400 to-blue-600"
                      : result.fitnessScore >= 40
                      ? "bg-gradient-to-r from-yellow-400 to-yellow-600"
                      : "bg-gradient-to-r from-orange-400 to-orange-600"
                  }`}
                  style={{ width: `${result.fitnessScore}%` }}
                >
                  <div className="h-full w-full animate-pulse opacity-50 bg-white"></div>
                </div>
              </div>

              <div className="flex justify-between mt-2 text-xs text-gray-500">
                <span>1</span>
                <span className="font-medium">
                  {result.fitnessScore >= 80
                    ? "💪 Perfect Timing"
                    : result.fitnessScore >= 60
                    ? "✅ Good Timing"
                    : result.fitnessScore >= 40
                    ? "⚠️ Could Improve"
                    : "🔄 Adjust Timing"}
                </span>
                <span>10</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
            <div className="bg-white rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-green-600">
                {result.calories}
              </p>
              <p className="text-sm text-gray-600">calories</p>
            </div>
            <div className="bg-white rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-blue-600">{result.protein}g</p>
              <p className="text-sm text-gray-600">protein</p>
            </div>
            <div className="bg-white rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-purple-600">{result.carbs}g</p>
              <p className="text-sm text-gray-600">carbs</p>
            </div>
            <div className="bg-white rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-orange-600">{result.fat}g</p>
              <p className="text-sm text-gray-600">fat</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function TodaysMeals() {
  const [dateFilter, setDateFilter] = useState<"today" | "week" | "month" | "custom">("today");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [editingFoodName, setEditingFoodName] = useState<string | null>(null);
  const [editingCustomNote, setEditingCustomNote] = useState<string | null>(null);
  const [exportOptions, setExportOptions] = useState({
    includeNutritionInsight: true,
    includeFitnessInsight: true,
    includeCustomNote: true,
  });

  const meals = useQuery(api.meals.getTodaysMeals) || [];
  const deleteMeal = useMutation(api.meals.deleteMeal);
  const updateFoodName = useMutation(api.meals.updateMealFoodName);
  const updateCustomNote = useMutation(api.meals.updateMealCustomNote);

  const handleDeleteMeal = async (mealId: any) => {
    if (window.confirm("Are you sure you want to delete this meal?")) {
      try {
        await deleteMeal({ id: mealId });
      } catch (error) {
        console.error("Error deleting meal:", error);
        alert("Failed to delete meal. Please try again.");
      }
    }
  };

  const handleSaveFoodName = async (mealId: any, newName: string) => {
    try {
      await updateFoodName({ id: mealId, foodName: newName });
      setEditingFoodName(null);
    } catch (error) {
      console.error("Error updating food name:", error);
      alert("Failed to update food name. Please try again.");
    }
  };

  const handleSaveCustomNote = async (mealId: any, note: string) => {
    try {
      await updateCustomNote({ id: mealId, customNote: note });
      setEditingCustomNote(null);
    } catch (error) {
      console.error("Error updating custom note:", error);
      alert("Failed to update custom note. Please try again.");
    }
  };

  // Calculate date range based on filter
  const getDateRange = () => {
    const now = new Date();
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    let startDate = new Date(now);

    switch (dateFilter) {
      case "today":
        startDate.setHours(0, 0, 0, 0);
        break;
      case "week":
        startDate.setDate(now.getDate() - 7);
        startDate.setHours(0, 0, 0, 0);
        break;
      case "month":
        startDate.setMonth(now.getMonth() - 1);
        startDate.setHours(0, 0, 0, 0);
        break;
      case "custom":
        if (customStartDate && customEndDate) {
          startDate = new Date(customStartDate);
          const customEnd = new Date(customEndDate);
          customEnd.setHours(23, 59, 59, 999);
          return { startTimestamp: startDate.getTime(), endTimestamp: customEnd.getTime() };
        }
        break;
    }

    return { startTimestamp: startDate.getTime(), endTimestamp: endOfDay.getTime() };
  };

  const filteredMeals = useQuery(
    api.meals.getMealsByDateRange,
    getDateRange()
  ) || [];

  const displayMeals = dateFilter === "today" ? meals : filteredMeals;

  const exportToPDF = () => {
    const mealsToExport = displayMeals;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFontSize(20);
    doc.text("FuelSense - Nutrition Log", pageWidth / 2, 20, {
      align: "center",
    });

    doc.setFontSize(12);
    doc.text(new Date().toLocaleDateString(), pageWidth / 2, 30, {
      align: "center",
    });

    let yPosition = 45;

    mealsToExport.forEach((meal, index) => {
      if (yPosition > 250) {
        doc.addPage();
        yPosition = 20;
      }

      // Food Name
      doc.setFontSize(14);
      doc.text(`${meal.foodName || "Meal"}`, 15, yPosition);
      yPosition += 6;

      doc.setFontSize(10);
      doc.text(`${new Date(meal.timestamp).toLocaleString()}`, 15, yPosition);
      yPosition += 8;

      if (meal.comment) {
        doc.text(`Context: ${meal.comment}`, 15, yPosition);
        yPosition += 6;
      }

      // Raw nutrition data
      doc.text(
        `Calories: ${meal.calories} | Protein: ${meal.protein}g | Carbs: ${meal.carbs}g | Fat: ${meal.fat}g`,
        15,
        yPosition
      );
      yPosition += 6;

      doc.text(`Health Score: ${meal.healthScore}/100`, 15, yPosition);
      yPosition += 6;

      if (meal.fitnessScore !== undefined) {
        doc.text(`Fitness Score: ${meal.fitnessScore}/100`, 15, yPosition);
        yPosition += 6;
      }

      // Custom Note (if included)
      if (exportOptions.includeCustomNote && meal.customNote) {
        yPosition += 2;
        doc.setFont(undefined, "bold");
        doc.text("Custom Note:", 15, yPosition);
        doc.setFont(undefined, "normal");
        yPosition += 5;
        const splitNote = doc.splitTextToSize(meal.customNote, pageWidth - 30);
        doc.text(splitNote, 15, yPosition);
        yPosition += splitNote.length * 5 + 3;
      }

      // Nutrition Insight (if included)
      if (exportOptions.includeNutritionInsight) {
        yPosition += 2;
        doc.setFont(undefined, "bold");
        doc.text("Nutrition Insight:", 15, yPosition);
        doc.setFont(undefined, "normal");
        yPosition += 5;
        const splitInsight = doc.splitTextToSize(meal.aiInsight, pageWidth - 30);
        doc.text(splitInsight, 15, yPosition);
        yPosition += splitInsight.length * 5 + 3;
      }

      // Fitness Timing Insight (if included)
      if (exportOptions.includeFitnessInsight && meal.fitnessTimingInsight) {
        yPosition += 2;
        doc.setFont(undefined, "bold");
        doc.text("Fitness Timing Insight:", 15, yPosition);
        doc.setFont(undefined, "normal");
        yPosition += 5;
        const splitFitness = doc.splitTextToSize(meal.fitnessTimingInsight, pageWidth - 30);
        doc.text(splitFitness, 15, yPosition);
        yPosition += splitFitness.length * 5 + 3;
      }

      yPosition += 5;
    });

    doc.save(`fuelsense-${new Date().toISOString().split("T")[0]}.pdf`);
    setShowExportMenu(false);
  };

  const exportToText = () => {
    const mealsToExport = displayMeals;
    let textContent = `FuelSense - Nutrition Log\n`;
    textContent += `Generated: ${new Date().toLocaleDateString()}\n`;
    textContent += `\n${"=".repeat(60)}\n\n`;

    mealsToExport.forEach((meal, index) => {
      textContent += `${meal.foodName || "MEAL"}\n`;
      textContent += `${new Date(meal.timestamp).toLocaleString()}\n`;
      textContent += `${"-".repeat(60)}\n`;

      if (meal.comment) {
        textContent += `Context: ${meal.comment}\n`;
      }

      textContent += `\nNutrition:\n`;
      textContent += `  - Calories: ${meal.calories} cal\n`;
      textContent += `  - Protein: ${meal.protein}g\n`;
      textContent += `  - Carbs: ${meal.carbs}g\n`;
      textContent += `  - Fat: ${meal.fat}g\n`;
      textContent += `  - Health Score: ${meal.healthScore}/100\n`;

      if (meal.fitnessScore !== undefined) {
        textContent += `  - Fitness Timing Score: ${meal.fitnessScore}/100\n`;
      }

      if (exportOptions.includeCustomNote && meal.customNote) {
        textContent += `\nCustom Note:\n${meal.customNote}\n`;
      }

      if (exportOptions.includeNutritionInsight) {
        textContent += `\nNutrition Insight:\n${meal.aiInsight}\n`;
      }

      if (exportOptions.includeFitnessInsight && meal.fitnessTimingInsight) {
        textContent += `\nFitness Timing Insight:\n${meal.fitnessTimingInsight}\n`;
      }

      textContent += `\n${"=".repeat(60)}\n\n`;
    });

    const blob = new Blob([textContent], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fuelsense-${new Date().toISOString().split("T")[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setShowExportMenu(false);
  };

  if (displayMeals.length === 0) {
    return (
      <section className="bg-white rounded-3xl shadow-lg p-8 text-center">
        <p className="text-gray-500">No meals logged today yet. Start by uploading your first meal!</p>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-3xl shadow-lg p-8 space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-semibold text-gray-800">
            Meals History
          </h2>
        </div>

        {/* Date Filter Buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setDateFilter("today")}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              dateFilter === "today"
                ? "bg-green-600 text-white shadow-md"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Today
          </button>
          <button
            onClick={() => setDateFilter("week")}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              dateFilter === "week"
                ? "bg-green-600 text-white shadow-md"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Last 7 Days
          </button>
          <button
            onClick={() => setDateFilter("month")}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              dateFilter === "month"
                ? "bg-green-600 text-white shadow-md"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Last 30 Days
          </button>
          <button
            onClick={() => setDateFilter("custom")}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              dateFilter === "custom"
                ? "bg-green-600 text-white shadow-md"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Custom Range
          </button>

          {/* Export Dropdown */}
          <div className="relative ml-auto">
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="px-6 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-all shadow-md hover:shadow-lg flex items-center gap-2"
            >
              📄 Export
              <span className="text-xs">{showExportMenu ? "▲" : "▼"}</span>
            </button>

            {showExportMenu && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-lg shadow-xl border border-gray-200 z-50 p-4">
                <h4 className="text-sm font-semibold text-gray-800 mb-3">Export Options</h4>

                {/* Checkboxes */}
                <div className="space-y-2 mb-4">
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exportOptions.includeNutritionInsight}
                      onChange={(e) => setExportOptions({...exportOptions, includeNutritionInsight: e.target.checked})}
                      className="w-4 h-4 rounded border-gray-300"
                    />
                    Include Nutrition Insights
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exportOptions.includeFitnessInsight}
                      onChange={(e) => setExportOptions({...exportOptions, includeFitnessInsight: e.target.checked})}
                      className="w-4 h-4 rounded border-gray-300"
                    />
                    Include Fitness Timing Insights
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exportOptions.includeCustomNote}
                      onChange={(e) => setExportOptions({...exportOptions, includeCustomNote: e.target.checked})}
                      className="w-4 h-4 rounded border-gray-300"
                    />
                    Include Custom Notes
                  </label>
                </div>

                <div className="border-t border-gray-200 pt-3 space-y-2">
                  <button
                    onClick={exportToPDF}
                    className="w-full px-4 py-2 text-left text-gray-700 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-2"
                  >
                    📄 Export as PDF
                  </button>
                  <button
                    onClick={exportToText}
                    className="w-full px-4 py-2 text-left text-gray-700 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-2"
                  >
                    📝 Export as Text
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Custom Date Range Inputs */}
        {dateFilter === "custom" && (
          <div className="flex flex-wrap gap-3 items-center p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700">From:</label>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200 outline-none text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700">To:</label>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-200 outline-none text-sm"
              />
            </div>
          </div>
        )}

        {/* Meal Count Display */}
        <div className="text-sm text-gray-600">
          Showing {displayMeals.length} meal{displayMeals.length !== 1 ? "s" : ""}
        </div>
      </div>

      <div className="space-y-6">
        {displayMeals.map((meal) => (
          <div
            key={meal._id}
            className="relative border border-gray-200 rounded-2xl p-6 hover:shadow-md transition-shadow"
          >
            {/* Delete Button */}
            <button
              onClick={() => handleDeleteMeal(meal._id)}
              className="absolute top-4 right-4 w-8 h-8 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-all shadow-md hover:shadow-lg z-10"
              title="Delete meal"
            >
              ✕
            </button>

            <div className="flex flex-col md:flex-row gap-6">
              <img
                src={meal.photoUrl || ""}
                alt="Meal"
                className="w-full md:w-48 h-48 object-cover rounded-xl"
              />
              <div className="flex-1 space-y-3">
                {/* Food Name - Editable */}
                <div>
                  {editingFoodName === meal._id ? (
                    <div className="flex gap-2 items-center">
                      <input
                        type="text"
                        defaultValue={meal.foodName}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            handleSaveFoodName(meal._id, e.currentTarget.value);
                          }
                          if (e.key === "Escape") {
                            setEditingFoodName(null);
                          }
                        }}
                        autoFocus
                        className="flex-1 px-3 py-1 border border-green-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-200 font-semibold text-lg"
                      />
                      <button
                        onClick={(e) => {
                          const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                          handleSaveFoodName(meal._id, input.value);
                        }}
                        className="px-3 py-1 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingFoodName(null)}
                        className="px-3 py-1 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 text-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <h4 className="text-lg font-bold text-gray-800">{meal.foodName || "Unnamed Meal"}</h4>
                      <button
                        onClick={() => setEditingFoodName(meal._id)}
                        className="text-gray-400 hover:text-green-600 transition-colors"
                        title="Edit food name"
                      >
                        ✏️
                      </button>
                    </div>
                  )}
                  <p className="text-sm text-gray-500">
                    {new Date(meal.timestamp).toLocaleTimeString()}
                  </p>
                  {meal.comment && (
                    <p className="text-sm text-gray-600 italic mt-1">
                      "{meal.comment}"
                    </p>
                  )}
                </div>

                {/* Custom Note Section */}
                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  {editingCustomNote === meal._id ? (
                    <div className="space-y-2">
                      <textarea
                        defaultValue={meal.customNote || ""}
                        placeholder="Add a custom note..."
                        rows={3}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setEditingCustomNote(null);
                          }
                        }}
                        autoFocus
                        className="w-full px-3 py-2 border border-yellow-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-yellow-300 text-sm resize-none"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => {
                            const textarea = e.currentTarget.parentElement?.previousElementSibling as HTMLTextAreaElement;
                            handleSaveCustomNote(meal._id, textarea.value);
                          }}
                          className="px-3 py-1 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 text-sm"
                        >
                          Save Note
                        </button>
                        <button
                          onClick={() => setEditingCustomNote(null)}
                          className="px-3 py-1 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 text-sm"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <h5 className="text-xs font-semibold text-gray-700">📝 Custom Note</h5>
                        <button
                          onClick={() => setEditingCustomNote(meal._id)}
                          className="text-xs text-yellow-700 hover:text-yellow-800 underline"
                        >
                          {meal.customNote ? "Edit" : "Add Note"}
                        </button>
                      </div>
                      {meal.customNote ? (
                        <p className="text-sm text-gray-700">{meal.customNote}</p>
                      ) : (
                        <p className="text-xs text-gray-400 italic">No custom note added</p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <h5 className="text-sm font-semibold text-gray-800 mb-2">✨ Nutrition Insight</h5>
                  <p className="text-gray-700 leading-relaxed">{meal.aiInsight}</p>
                </div>

                {/* Fitness Timing Insight (conditional) */}
                {meal.fitnessTimingInsight && (
                  <div className="mt-3 p-4 bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl border border-blue-200">
                    <h5 className="text-sm font-semibold text-gray-800 mb-2">
                      🏋️ Fitness Timing Insight
                      {meal.trainingContext && meal.hoursFromTraining && (
                        <span className="ml-2 text-xs font-normal text-gray-600">
                          ({meal.hoursFromTraining}h {meal.trainingContext} training)
                        </span>
                      )}
                    </h5>
                    <p className="text-gray-700 leading-relaxed text-sm">{meal.fitnessTimingInsight}</p>
                  </div>
                )}

                {/* Health Meter */}
                <div className="mt-4 p-4 bg-gradient-to-br from-green-50 to-blue-50 rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <h5 className="text-sm font-semibold text-gray-700">Health Score</h5>
                    <span className="text-xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent">
                      {Math.round(meal.healthScore / 10)}/10
                    </span>
                  </div>

                  <div className="relative h-3 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        meal.healthScore >= 80
                          ? "bg-gradient-to-r from-green-400 to-green-600"
                          : meal.healthScore >= 60
                          ? "bg-gradient-to-r from-yellow-400 to-yellow-600"
                          : meal.healthScore >= 40
                          ? "bg-gradient-to-r from-orange-400 to-orange-600"
                          : "bg-gradient-to-r from-red-400 to-red-600"
                      }`}
                      style={{ width: `${meal.healthScore}%` }}
                    ></div>
                  </div>

                  <div className="flex justify-center mt-1 text-xs font-medium text-gray-600">
                    {meal.healthScore >= 80
                      ? "🌟 Excellent"
                      : meal.healthScore >= 60
                      ? "👍 Good"
                      : meal.healthScore >= 40
                      ? "⚠️ Fair"
                      : "⚡ Needs Balance"}
                  </div>
                </div>

                {/* Fitness Score (conditional) */}
                {meal.fitnessScore !== undefined && (
                  <div className="mt-3 p-4 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border border-purple-200">
                    <div className="flex items-center justify-between mb-2">
                      <h5 className="text-sm font-semibold text-gray-700">Fitness Timing Score</h5>
                      <span className="text-xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                        {Math.round(meal.fitnessScore / 10)}/10
                      </span>
                    </div>

                    <div className="relative h-3 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          meal.fitnessScore >= 80
                            ? "bg-gradient-to-r from-purple-400 to-purple-600"
                            : meal.fitnessScore >= 60
                            ? "bg-gradient-to-r from-blue-400 to-blue-600"
                            : meal.fitnessScore >= 40
                            ? "bg-gradient-to-r from-yellow-400 to-yellow-600"
                            : "bg-gradient-to-r from-orange-400 to-orange-600"
                        }`}
                        style={{ width: `${meal.fitnessScore}%` }}
                      ></div>
                    </div>

                    <div className="flex justify-center mt-1 text-xs font-medium text-gray-600">
                      {meal.fitnessScore >= 80
                        ? "💪 Perfect Timing"
                        : meal.fitnessScore >= 60
                        ? "✅ Good Timing"
                        : meal.fitnessScore >= 40
                        ? "⚠️ Could Improve"
                        : "🔄 Adjust Timing"}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 text-sm">
                  <span className="px-3 py-1 bg-gray-100 rounded-lg">
                    {meal.calories} cal
                  </span>
                  <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg">
                    {meal.protein}g protein
                  </span>
                  <span className="px-3 py-1 bg-purple-100 text-purple-700 rounded-lg">
                    {meal.carbs}g carbs
                  </span>
                  <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-lg">
                    {meal.fat}g fat
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
