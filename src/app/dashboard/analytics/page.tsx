import { BarChart3, Clock, TrendingUp, Users } from "lucide-react";
import { Header } from "@/components/layout/header";
import { FeatureGate } from "@/components/shared/feature-gate";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const analyticsData = {
  overview: {
    totalProjects: 12,
    activeTasks: 47,
    completedTasks: 234,
    teamMembers: 8,
  },
  weeklyProgress: [
    { day: "Mon", tasks: 12 },
    { day: "Tue", tasks: 19 },
    { day: "Wed", tasks: 15 },
    { day: "Thu", tasks: 25 },
    { day: "Fri", tasks: 18 },
    { day: "Sat", tasks: 8 },
    { day: "Sun", tasks: 5 },
  ],
  topPerformers: [
    { name: "Sarah Chen", tasksCompleted: 24, avatar: "SC" },
    { name: "Michael Park", tasksCompleted: 21, avatar: "MP" },
    { name: "Emma Wilson", tasksCompleted: 18, avatar: "EW" },
  ],
};

export default function AnalyticsPage() {
  const analyticsEnabled = false;

  return (
    <div className="min-h-screen">
      <Header
        title="Analytics"
        subtitle="Insights into your team&apos;s performance"
      />

      <div className="p-6 fade-in">
        <FeatureGate
          enabled={analyticsEnabled}
          featureName="Analytics"
          showUpgrade={true}
        >
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Total Projects
                  </CardTitle>
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {analyticsData.overview.totalProjects}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    +2 from last month
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Active Tasks
                  </CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {analyticsData.overview.activeTasks}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Across all projects
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Completed Tasks
                  </CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {analyticsData.overview.completedTasks}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    +18% from last month
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Team Members
                  </CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {analyticsData.overview.teamMembers}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Active contributors
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Weekly Progress</CardTitle>
                  <CardDescription>Tasks completed this week</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end justify-between gap-2 h-40">
                    {analyticsData.weeklyProgress.map((data) => (
                      <div
                        key={data.day}
                        className="flex flex-1 flex-col items-center gap-2"
                      >
                        <div
                          className="w-full rounded-t-md bg-primary transition-all"
                          style={{
                            height: `${(data.tasks / 30) * 100}%`,
                            minHeight: "4px",
                          }}
                        />
                        <span className="text-xs text-muted-foreground">
                          {data.day}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Top Performers</CardTitle>
                  <CardDescription>
                    Team members with most completed tasks
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {analyticsData.topPerformers.map((performer, index) => (
                      <div
                        key={performer.name}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-medium">
                            {performer.avatar}
                          </div>
                          <div>
                            <p className="text-sm font-medium">
                              {performer.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {performer.tasksCompleted} tasks completed
                            </p>
                          </div>
                        </div>
                        <span className="text-lg font-bold text-primary">
                          #{index + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </FeatureGate>
      </div>
    </div>
  );
}
