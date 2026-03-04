#pragma once

#include <string>
#include <map>
#include <vector>
#include <variant>

// Forward declarations
using ConfigValue = std::variant<int, double, bool, std::string, std::vector<int>, std::vector<double>, std::vector<std::string>>;

// Extracts parameter of given type
template<typename T>
const T& getAs(const ConfigValue& value) {
    return std::get<T>(value);
}

std::map<std::string, ConfigValue> parseConfig(const std::string& filename);

